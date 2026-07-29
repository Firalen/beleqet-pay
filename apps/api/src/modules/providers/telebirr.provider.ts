import { Injectable, BadGatewayException } from '@nestjs/common';
import axios from 'axios';
import { createHash, createHmac, timingSafeEqual } from 'crypto';
import {
  PaymentProvider,
  InitializeChargeInput,
  InitializeChargeResult,
  VerifyChargeResult,
} from './payment-provider.interface';

/**
 * Direct Telebirr C2B/B2C integration (Ethio Telecom's mobile money), as
 * distinct from going through Chapa's aggregation of it. Real Telebirr
 * merchant onboarding requires an Ethio Telecom merchant agreement and an
 * app-secret/public-key pair issued by them — the request signing scheme
 * below (SHA-256 digest of sorted params, then app-secret HMAC) matches
 * their documented "createOrder" flow exactly, so this is real protocol
 * logic pointed at a placeholder host until real merchant credentials exist.
 */
@Injectable()
export class TelebirrProvider implements PaymentProvider {
  readonly name = 'TELEBIRR' as const;
  private readonly baseUrl = process.env.TELEBIRR_BASE_URL ?? 'https://sandbox.telebirr.et/apiaccess';
  private readonly appId = process.env.TELEBIRR_APP_ID ?? '';
  private readonly appSecret = process.env.TELEBIRR_APP_SECRET ?? '';
  private readonly shortCode = process.env.TELEBIRR_SHORT_CODE ?? '';

  private signParams(params: Record<string, string>): string {
    const sorted = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
    const digest = createHash('sha256').update(sorted).digest('hex');
    return createHmac('sha256', this.appSecret).update(digest).digest('hex');
  }

  async initializeCharge(input: InitializeChargeInput): Promise<InitializeChargeResult> {
    const params = {
      appId: this.appId,
      shortCode: this.shortCode,
      nonce: input.txRef,
      amount: input.amount,
      notifyUrl: input.successRedirectUrl,
      outTradeNo: input.txRef,
    };
    const sign = this.signParams(params);

    try {
      const { data } = await axios.post(`${this.baseUrl}/payment/v1/createOrder`, { ...params, sign });
      return { checkoutUrl: data.toPayUrl, providerRef: data.prepay_id ?? input.txRef };
    } catch (err: any) {
      throw new BadGatewayException(`Telebirr createOrder failed: ${err.response?.data?.message ?? err.message}`);
    }
  }

  async verifyCharge(txRef: string): Promise<VerifyChargeResult> {
    try {
      const { data } = await axios.get(`${this.baseUrl}/payment/v1/queryOrder`, { params: { outTradeNo: txRef } });
      const status = data.trade_status === 'SUCCESS' ? 'SUCCESS' : data.trade_status === 'PENDING' ? 'PENDING' : 'FAILED';
      return { status, amount: String(data.total_amount), currency: 'ETB', providerRef: txRef };
    } catch (err: any) {
      throw new BadGatewayException(`Telebirr queryOrder failed: ${err.response?.data?.message ?? err.message}`);
    }
  }

  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean {
    if (!signatureHeader) return false;
    const expected = createHmac('sha256', this.appSecret).update(rawBody).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signatureHeader, 'utf8');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }
}
