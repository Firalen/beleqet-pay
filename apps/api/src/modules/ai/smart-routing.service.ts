import { Injectable } from '@nestjs/common';
import { ProviderName } from '../providers/payment-provider.interface';

/**
 * SmartRoutingAiService — picks a primary rail, with an aggregator fallback.
 *
 * Today's rule: ETB domestic → EthSwitch (interbank) as primary, Chapa as
 * fallback if EthSwitch initialization throws. Foreign-currency → Stripe.
 * Mobile-money-specific flows (msisdn present) prefer Telebirr/M-PESA.
 * Structured so a real success-rate tracker (per-provider rolling success
 * rate, latency, cost) can replace `chooseProvider`'s body later without
 * any caller changing.
 */
@Injectable()
export class SmartRoutingAiService {
  chooseProvider(input: { currency: string; msisdn?: string; preferWeb3?: boolean; country?: string }): ProviderName {
    if (input.preferWeb3) return 'WEB3';

    if (input.currency.toUpperCase() === 'ETB') {
      if (input.msisdn?.startsWith('251')) return 'TELEBIRR';
      return 'ETHSWITCH';
    }
    if (input.currency.toUpperCase() === 'KES') return 'MPESA';
    if (input.country && input.country !== 'ET') return 'FOREIGN_BANK';
    return 'STRIPE';
  }

  /** Fallback chain a caller can walk if the primary rail's initializeCharge() throws. */
  fallbackChain(primary: ProviderName): ProviderName[] {
    const chains: Partial<Record<ProviderName, ProviderName[]>> = {
      ETHSWITCH: ['CHAPA'],
      TELEBIRR: ['CHAPA'],
      FOREIGN_BANK: ['STRIPE'],
    };
    return chains[primary] ?? [];
  }
}
