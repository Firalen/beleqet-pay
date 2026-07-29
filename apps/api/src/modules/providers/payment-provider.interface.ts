export interface InitializeChargeInput {
  txRef: string;
  amount: string;
  currency: string;
  customerEmail: string;
  successRedirectUrl: string;
  msisdn?: string;
  metadata?: Record<string, unknown>;
}

export interface InitializeChargeResult {
  checkoutUrl: string;
  providerRef: string;
}

export interface VerifyChargeResult {
  status: 'SUCCESS' | 'FAILED' | 'PENDING';
  amount: string;
  currency: string;
  providerRef: string;
}

export type ProviderName = 'ETHSWITCH' | 'TELEBIRR' | 'MPESA' | 'FOREIGN_BANK' | 'CHAPA' | 'STRIPE' | 'WEB3';

/**
 * Every gateway/rail implements this same shape so the rest of the system
 * (webhooks, ledger, queues) never has to branch on "which rail is this"
 * outside of PaymentProviderFactory / SmartRoutingAiService.
 */
export interface PaymentProvider {
  readonly name: ProviderName;
  initializeCharge(input: InitializeChargeInput): Promise<InitializeChargeResult>;
  verifyCharge(txRef: string): Promise<VerifyChargeResult>;
  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean;
}
