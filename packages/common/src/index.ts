/**
 * Shared DTOs, enums, and core types used by both apps/api and
 * packages/checkout-sdk — one definition of "what a provider name is" or
 * "what a transaction status can be" instead of copy-pasted unions
 * drifting apart between the backend and the client SDK.
 */

export type ProviderName =
  | 'ETHSWITCH'
  | 'TELEBIRR'
  | 'MPESA'
  | 'FOREIGN_BANK'
  | 'CHAPA'
  | 'STRIPE'
  | 'WEB3';

export type TransactionStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED' | 'DISPUTED';

export type SupportedCurrency = 'ETB' | 'USD' | 'EUR' | 'GBP' | 'KES' | 'USDT' | 'USDC';

export interface CreateCheckoutSessionDto {
  amount: string;
  currency: SupportedCurrency;
  customerEmail: string;
  successRedirectUrl: string;
  preferredProvider?: ProviderName;
  msisdn?: string;
  country?: string;
  preferWeb3?: boolean;
  metadata?: Record<string, unknown>;
}

export interface CheckoutSessionResponseDto {
  txRef: string;
  checkoutUrl: string;
  provider: ProviderName;
  riskScore: number;
}

export interface TransactionDto {
  txRef: string;
  amount: string;
  currency: SupportedCurrency;
  provider: ProviderName;
  status: TransactionStatus;
  createdAt: string;
}

export const PROVIDER_DISPLAY_NAMES: Record<ProviderName, string> = {
  ETHSWITCH: 'EthSwitch interbank',
  TELEBIRR: 'Telebirr',
  MPESA: 'M-PESA',
  FOREIGN_BANK: 'Foreign bank (Open Banking)',
  CHAPA: 'Chapa',
  STRIPE: 'Stripe',
  WEB3: 'Web3 / stablecoin escrow',
};
