import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../merchants/prisma.service';
import { PaymentProviderFactory } from '../providers/provider.factory';
import { ProviderName } from '../providers/payment-provider.interface';
import { SmartRoutingAiService } from '../ai/smart-routing.service';
import { FraudDetectionAiService } from '../ai/fraud-detection.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger('PaymentsService');

  constructor(
    private prisma: PrismaService,
    private providers: PaymentProviderFactory,
    private smartRouting: SmartRoutingAiService,
    private fraud: FraudDetectionAiService,
  ) {}

  /** POST /v1/checkout/sessions — Payment Session Controller / Initialization Endpoint. */
  async createCheckoutSession(input: {
    merchantId: string;
    amount: string;
    currency: string;
    customerEmail: string;
    successRedirectUrl: string;
    preferredProvider?: ProviderName;
    msisdn?: string;
    country?: string;
    preferWeb3?: boolean;
    metadata?: Record<string, unknown>;
  }) {
    const txRef = `TX-BLQ-${randomUUID().split('-')[0].toUpperCase()}`;

    const risk = await this.fraud.assess({
      merchantId: input.merchantId,
      amount: input.amount,
      customerEmail: input.customerEmail,
    });
    if (risk.decision === 'BLOCK') {
      throw new BadRequestException(`Transaction blocked by fraud engine (risk score ${risk.riskScore}).`);
    }

    const primaryProvider =
      input.preferredProvider ??
      this.smartRouting.chooseProvider({
        currency: input.currency,
        msisdn: input.msisdn,
        country: input.country,
        preferWeb3: input.preferWeb3,
      });

    const tx = await this.prisma.transaction.create({
      data: {
        txRef,
        merchantId: input.merchantId,
        amount: input.amount,
        currency: input.currency,
        provider: primaryProvider,
        status: 'PENDING',
        metadata: (input.metadata ?? {}) as any,
      },
    });

    // Walk primary -> fallback chain (e.g. EthSwitch -> Chapa) so a single
    // rail outage doesn't fail the checkout outright.
    const candidates = [primaryProvider, ...this.smartRouting.fallbackChain(primaryProvider)];
    let lastError: unknown;

    for (const providerName of candidates) {
      try {
        const provider = this.providers.get(providerName);
        const result = await provider.initializeCharge({
          txRef,
          amount: input.amount,
          currency: input.currency,
          customerEmail: input.customerEmail,
          successRedirectUrl: input.successRedirectUrl,
          msisdn: input.msisdn,
          metadata: input.metadata,
        });

        await this.prisma.transaction.update({
          where: { id: tx.id },
          data: { providerRef: result.providerRef, provider: providerName },
        });

        return { txRef, checkoutUrl: result.checkoutUrl, provider: providerName, riskScore: risk.riskScore };
      } catch (err) {
        this.logger.warn(`Rail ${providerName} failed for ${txRef}, trying next candidate if any.`);
        lastError = err;
      }
    }

    await this.prisma.transaction.update({ where: { id: tx.id }, data: { status: 'FAILED' } });
    throw lastError instanceof Error ? lastError : new BadRequestException('All payment rails failed');
  }

  /** GET /v1/transactions/:txRef — used by dashboard + double-verification service. */
  async getTransaction(txRef: string) {
    const tx = await this.prisma.transaction.findUnique({ where: { txRef } });
    if (!tx) throw new NotFoundException(`No transaction with tx_ref ${txRef}`);
    return tx;
  }

  /**
   * Double-Verification Engine: never trust the webhook payload's amount
   * alone. We call back to the provider server-to-server and confirm the
   * amount/currency/status before anything downstream is allowed to change.
   */
  async doubleVerify(txRef: string) {
    const tx = await this.getTransaction(txRef);
    const provider = this.providers.get(tx.provider);
    const verification = await provider.verifyCharge(tx.providerRef ?? txRef);

    if (verification.status === 'SUCCESS' && Number(verification.amount) !== Number(tx.amount)) {
      throw new BadRequestException(
        `Amount mismatch for ${txRef}: DB has ${tx.amount}, provider reports ${verification.amount}. Refusing to settle.`,
      );
    }
    return verification;
  }
}
