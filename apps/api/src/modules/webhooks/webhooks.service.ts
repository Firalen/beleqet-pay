import { Injectable } from '@nestjs/common';
import { PrismaService } from '../merchants/prisma.service';
import { PaymentSettlementQueue } from '../queue/payment-settlement.queue';
import { ProviderName } from '../providers/payment-provider.interface';

@Injectable()
export class WebhooksService {
  constructor(private prisma: PrismaService, private queue: PaymentSettlementQueue) {}

  /** Each rail names its own transaction reference field differently in its callback payload. */
  private extractTxRef(provider: ProviderName, payload: any): string | undefined {
    switch (provider) {
      case 'CHAPA':
      case 'ETHSWITCH':
        return payload.tx_ref ?? payload.de62_private_tx_ref;
      case 'STRIPE':
        return payload.data?.object?.metadata?.tx_ref;
      case 'TELEBIRR':
        return payload.outTradeNo;
      case 'MPESA':
        return payload.CheckoutRequestID ?? payload.Body?.stkCallback?.CheckoutRequestID;
      case 'FOREIGN_BANK':
        return payload.MsgId ?? payload.OrgnlMsgId;
      case 'WEB3':
        return payload.tx_ref;
      default:
        return payload.tx_ref;
    }
  }

  /**
   * Fast-Ack path: log the (already signature-verified) webhook, then push
   * to BullMQ and return immediately. The 200 OK must go back to the rail
   * fast or it'll retry-storm us; all real business logic (double-verify,
   * ledger posting, feature unlocking, notifications) happens in the async
   * worker, not in this request/response cycle.
   */
  async handleVerifiedWebhook(provider: ProviderName, payload: any, ip: string | undefined) {
    const txRef = this.extractTxRef(provider, payload);

    await this.prisma.webhookAuditLog.create({
      data: { provider, txRef, ip, verified: true, rawPayload: payload },
    });

    await this.queue.enqueueSettlement({ provider, txRef: txRef ?? 'UNKNOWN', rawEvent: payload });
    return { received: true };
  }
}
