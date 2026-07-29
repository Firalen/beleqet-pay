import { Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import {
  PaymentProvider,
  InitializeChargeInput,
  InitializeChargeResult,
  VerifyChargeResult,
} from '../providers/payment-provider.interface';

/**
 * Web3 / P2P escrow rail — interface stub only.
 *
 * HONEST SCOPE: this implements the PaymentProvider contract so the rest
 * of the switch (routing, ledger, webhooks) can treat a stablecoin
 * settlement the same way it treats any other rail — but the methods
 * below do NOT move real USDT/crypto. Doing that safely and legally needs:
 * a licensed custodian or exchange partner (for actual custody and
 * on/off-ramp), a chosen chain + wallet infrastructure (multi-sig or MPC,
 * never a single hot key), and — depending on jurisdiction — a VASP
 * license. Wiring a real chain SDK (e.g. ethers.js against a specific
 * USDT contract) is a small addition once those decisions are made; what
 * matters more is not faking custody logic that would move real money
 * with no license or custodian behind it.
 */
@Injectable()
export class Web3Provider implements PaymentProvider {
  readonly name = 'WEB3' as const;
  private readonly webhookSecret = process.env.WEB3_WEBHOOK_SECRET ?? '';

  async initializeCharge(input: InitializeChargeInput): Promise<InitializeChargeResult> {
    // Real version: generate a deposit address (or payment-request URI) from
    // your custodian's API, scoped to this txRef, with a short expiry.
    return {
      checkoutUrl: `beleqetpay://web3-escrow?tx_ref=${input.txRef}&amount=${input.amount}&asset=USDT`,
      providerRef: input.txRef,
    };
  }

  async verifyCharge(txRef: string): Promise<VerifyChargeResult> {
    // Real version: query your custodian/chain-indexer for confirmations
    // reaching the required depth before ever reporting SUCCESS.
    return { status: 'PENDING', amount: '0.00', currency: 'USDT', providerRef: txRef };
  }

  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean {
    if (!signatureHeader) return false;
    const expected = createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signatureHeader, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }
}
