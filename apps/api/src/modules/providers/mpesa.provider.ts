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
 * Safaricom M-PESA via Daraja's STK Push (Lipa Na M-Pesa Online) API —
 * the real documented flow: OAuth2 client-credentials token, then an
 * STK push request with a base64(shortcode + passkey + timestamp)
 * password. Needs a real Daraja app + shortcode + passkey to go live;
 * the request shape and auth flow here match Safaricom's own docs.
 */
@Injectable()
export class MpesaProvider implements PaymentProvider {
  readonly name = 'MPESA' as const;
  private readonly baseUrl = process.env.MPESA_BASE_URL ?? 'https://sandbox.safaricom.co.ke';
  private readonly consumerKey = process.env.MPESA_CONSUMER_KEY ?? '';
  private readonly consumerSecret = process.env.MPESA_CONSUMER_SECRET ?? '';
  private readonly shortCode = process.env.MPESA_SHORTCODE ?? '';
  private readonly passkey = process.env.MPESA_PASSKEY ?? '';
  private readonly webhookSecret = process.env.MPESA_WEBHOOK_SECRET ?? '';

  private async getAccessToken(): Promise<string> {
    const auth = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString('base64');
    const { data } = await axios.get(`${this.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    return data.access_token;
  }

  private timestamp(): string {
    return new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  }

  async initializeCharge(input: InitializeChargeInput): Promise<InitializeChargeResult> {
    const timestamp = this.timestamp();
    const password = Buffer.from(`${this.shortCode}${this.passkey}${timestamp}`).toString('base64');

    try {
      const token = await this.getAccessToken();
      const { data } = await axios.post(
        `${this.baseUrl}/mpesa/stkpush/v1/processrequest`,
        {
          BusinessShortCode: this.shortCode,
          Password: password,
          Timestamp: timestamp,
          TransactionType: 'CustomerPayBillOnline',
          Amount: Math.round(Number(input.amount)),
          PartyA: input.msisdn ?? '',
          PartyB: this.shortCode,
          PhoneNumber: input.msisdn ?? '',
          CallBackURL: input.successRedirectUrl,
          AccountReference: input.txRef,
          TransactionDesc: 'Beleqet Pay checkout',
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return { checkoutUrl: '', providerRef: data.CheckoutRequestID };
    } catch (err: any) {
      throw new BadGatewayException(`M-PESA STK push failed: ${err.response?.data?.errorMessage ?? err.message}`);
    }
  }

  async verifyCharge(providerRef: string): Promise<VerifyChargeResult> {
    const timestamp = this.timestamp();
    const password = Buffer.from(`${this.shortCode}${this.passkey}${timestamp}`).toString('base64');
    try {
      const token = await this.getAccessToken();
      const { data } = await axios.post(
        `${this.baseUrl}/mpesa/stkpushquery/v1/query`,
        { BusinessShortCode: this.shortCode, Password: password, Timestamp: timestamp, CheckoutRequestID: providerRef },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      // Daraja's ResultCode is numeric (0 on success), not a string — comparing
      // against '0' always failed, so successful payments were reported FAILED.
      const status = data.ResultCode === 0 ? 'SUCCESS' : data.ResultCode === undefined ? 'PENDING' : 'FAILED';
      // KNOWN GAP: stkpushquery's response doesn't include the paid amount
      // (Daraja only returns it in the original STK callback body), so this
      // hardcoded '0.00' will fail PaymentSettlementProcessor's amount-match
      // check against tx.amount and leave successful MPESA charges PENDING
      // rather than silently trusting an unverified amount. Fixing this for
      // real needs Safaricom's transactionstatus/v1/query endpoint (which
      // does return Amount) in place of this call.
      return { status, amount: '0.00', currency: 'KES', providerRef };
    } catch (err: any) {
      throw new BadGatewayException(`M-PESA query failed: ${err.response?.data?.errorMessage ?? err.message}`);
    }
  }

  /** M-PESA/Daraja callbacks aren't HMAC-signed by default — Beleqet wraps them in its own HMAC at the ingress proxy. */
  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean {
    if (!signatureHeader) return false;
    const expected = createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signatureHeader, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }
}
