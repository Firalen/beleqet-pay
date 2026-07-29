import { Injectable } from '@nestjs/common';
import Decimal from 'decimal.js';
import { ProviderName } from '../providers/payment-provider.interface';

/**
 * DynamicPricingAiEngine — computes the platform fee per transaction.
 * Real rate table today, one row per rail — interbank/mobile-money rails
 * are cheaper than aggregator/card rails, mirroring real-world cost
 * structures. "Dynamic" hook (volume-tiered discounts) is structured but
 * conservatively defaults to the flat rate until a merchant's tier is
 * wired up from the Subscriptions module.
 */
@Injectable()
export class DynamicPricingAiEngine {
  private readonly baseRatePercent: Record<ProviderName, string> = {
    ETHSWITCH: '1.2',
    TELEBIRR: '1.5',
    MPESA: '1.5',
    FOREIGN_BANK: '2.0',
    CHAPA: '2.5',
    STRIPE: '3.4',
    WEB3: '1.0',
  };

  calculateFee(input: { amount: string; provider: ProviderName }): string {
    const rate = new Decimal(this.baseRatePercent[input.provider]).div(100);
    return new Decimal(input.amount).mul(rate).toFixed(2);
  }
}
