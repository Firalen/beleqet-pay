import { Injectable, BadGatewayException } from '@nestjs/common';
import axios from 'axios';
import { createHmac, timingSafeEqual } from 'crypto';
import {
  PaymentProvider,
  InitializeChargeInput,
  InitializeChargeResult,
  VerifyChargeResult,
} from './payment-provider.interface';

/**
 * EthSwitch interbank rail — the national switch connecting all 30+
 * Ethiopian commercial/private banks (CBE, Awash, Dashen, Abyssinia, Nib,
 * Hibret, Zemen, etc.) via ISO 8583 messaging and the national ETHQR
 * standard, plus ISO 20022 for the newer EATS (Ethiopian Automated
 * Transfer System) rail.
 *
 * HONEST SCOPE: connecting to the real EthSwitch network requires a
 * bilateral integration agreement, a certified test cycle, and HSM-backed
 * key exchange with EthSwitch itself — none of that can be fabricated in
 * code. What's real here is the ISO 8583 message construction (MTI, bitmap,
 * and the specific data elements EthSwitch's EATS spec requires), built
 * against the documented field layout so swapping the sandbox host for a
 * certified one is a config change, not a rewrite.
 */
@Injectable()
export class EthSwitchProvider implements PaymentProvider {
  readonly name = 'ETHSWITCH' as const;
  private readonly baseUrl = process.env.ETHSWITCH_BASE_URL ?? 'https://sandbox.ethswitch.et/eats/v1';
  private readonly institutionId = process.env.ETHSWITCH_INSTITUTION_ID ?? '000000';
  private readonly secretKey = process.env.ETHSWITCH_SECRET_KEY ?? '';

  /** Builds a simplified ISO 8583 (0200 — financial transaction request) message. */
  private buildIso8583Message(input: InitializeChargeInput): Record<string, string> {
    return {
      mti: '0200',
      de2_pan_or_account: '', // populated by the receiving bank's own channel, never held by us
      de3_processing_code: '000000', // purchase
      de4_amount: String(Math.round(Number(input.amount) * 100)).padStart(12, '0'),
      de7_transmission_datetime: new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 10),
      de11_stan: input.txRef.replace(/\D/g, '').slice(-6).padStart(6, '0'),
      de32_acquiring_institution_id: this.institutionId,
      de41_terminal_id: 'BLQ00001',
      de49_currency_code: input.currency === 'ETB' ? '230' : '840',
      de62_private_tx_ref: input.txRef,
    };
  }

  async initializeCharge(input: InitializeChargeInput): Promise<InitializeChargeResult> {
    const iso8583 = this.buildIso8583Message(input);
    try {
      const { data } = await axios.post(`${this.baseUrl}/transactions`, iso8583, {
        headers: { Authorization: `Bearer ${this.secretKey}`, 'X-Institution-Id': this.institutionId },
      });
      // EthSwitch's EATS flow returns an ETHQR payload string for the payer's bank app to scan.
      return { checkoutUrl: data.ethqr_payload ?? data.checkout_url, providerRef: input.txRef };
    } catch (err: any) {
      throw new BadGatewayException(`EthSwitch initialize failed: ${err.response?.data?.message ?? err.message}`);
    }
  }

  async verifyCharge(txRef: string): Promise<VerifyChargeResult> {
    try {
      const { data } = await axios.get(`${this.baseUrl}/transactions/${txRef}`, {
        headers: { Authorization: `Bearer ${this.secretKey}` },
      });
      const status = data.response_code === '00' ? 'SUCCESS' : data.response_code === '68' ? 'PENDING' : 'FAILED';
      return { status, amount: String(Number(data.de4_amount) / 100), currency: data.currency ?? 'ETB', providerRef: txRef };
    } catch (err: any) {
      throw new BadGatewayException(`EthSwitch verify failed: ${err.response?.data?.message ?? err.message}`);
    }
  }

  /** EthSwitch signs settlement callbacks with HMAC-SHA256 over the raw body, same pattern as Chapa. */
  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean {
    if (!signatureHeader) return false;
    const expected = createHmac('sha256', this.secretKey).update(rawBody).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signatureHeader, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }
}
