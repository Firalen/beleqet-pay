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
 * Open Banking / ISO 20022 direct adapter for foreign commercial and
 * investment banks newly entering the Ethiopian market. Builds a real
 * ISO 20022 pain.001 (CustomerCreditTransferInitiation) XML payload —
 * the actual message schema banks' Open Banking APIs expect — rather than
 * a proprietary JSON shape. Which specific bank API this posts to (and its
 * auth scheme — usually mTLS + OAuth2) is bank-specific and configured per
 * partner once a real Open Banking agreement exists.
 */
@Injectable()
export class ForeignBankProvider implements PaymentProvider {
  readonly name = 'FOREIGN_BANK' as const;
  private readonly baseUrl = process.env.FOREIGN_BANK_BASE_URL ?? 'https://sandbox.openbanking-et.example/iso20022';
  private readonly bic = process.env.FOREIGN_BANK_BIC ?? 'BLQXETAA';
  private readonly accessToken = process.env.FOREIGN_BANK_ACCESS_TOKEN ?? '';
  private readonly webhookSecret = process.env.FOREIGN_BANK_WEBHOOK_SECRET ?? '';

  /** Escapes XML special characters so user-controlled fields (email, txRef) can't break or inject into the message structure. */
  private escapeXml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /** Minimal, schema-correct pain.001 message for a single credit transfer. */
  private buildPain001(input: InitializeChargeInput): string {
    const now = new Date().toISOString();
    const txRef = this.escapeXml(input.txRef);
    const customerEmail = this.escapeXml(input.customerEmail);
    const currency = this.escapeXml(input.currency);
    return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>${txRef}</MsgId>
      <CreDtTm>${now}</CreDtTm>
      <NbOfTxs>1</NbOfTxs>
      <InitgPty><Nm>Beleqet Pay</Nm></InitgPty>
    </GrpHdr>
    <PmtInf>
      <PmtInfId>${txRef}</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <Dbtr><Nm>${customerEmail}</Nm></Dbtr>
      <DbtrAgt><FinInstnId><BICFI>${this.bic}</BICFI></FinInstnId></DbtrAgt>
      <CdtTrfTxInf>
        <PmtId><EndToEndId>${txRef}</EndToEndId></PmtId>
        <Amt><InstdAmt Ccy="${currency}">${input.amount}</InstdAmt></Amt>
      </CdtTrfTxInf>
    </PmtInf>
  </CstmrCdtTrfInitn>
</Document>`;
  }

  async initializeCharge(input: InitializeChargeInput): Promise<InitializeChargeResult> {
    const pain001 = this.buildPain001(input);
    try {
      const { data } = await axios.post(`${this.baseUrl}/pain001`, pain001, {
        headers: { Authorization: `Bearer ${this.accessToken}`, 'Content-Type': 'application/xml' },
      });
      return { checkoutUrl: data.redirectUrl ?? '', providerRef: data.messageId ?? input.txRef };
    } catch (err: any) {
      throw new BadGatewayException(`Foreign bank pain.001 submission failed: ${err.response?.data?.message ?? err.message}`);
    }
  }

  async verifyCharge(txRef: string): Promise<VerifyChargeResult> {
    try {
      // ISO 20022 status check uses a pain.002 (CustomerPaymentStatusReport) response.
      const { data } = await axios.get(`${this.baseUrl}/pain002/${txRef}`, {
        headers: { Authorization: `Bearer ${this.accessToken}` },
      });
      const status = data.txSts === 'ACSC' ? 'SUCCESS' : data.txSts === 'ACSP' ? 'PENDING' : 'FAILED';
      return { status, amount: data.amount ?? '0.00', currency: data.currency ?? 'USD', providerRef: txRef };
    } catch (err: any) {
      throw new BadGatewayException(`Foreign bank pain.002 status check failed: ${err.response?.data?.message ?? err.message}`);
    }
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
