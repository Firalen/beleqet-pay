import { Injectable } from '@nestjs/common';
import { ChapaProvider } from './chapa.provider';
import { StripeProvider } from './stripe.provider';
import { EthSwitchProvider } from './ethswitch.provider';
import { TelebirrProvider } from './telebirr.provider';
import { MpesaProvider } from './mpesa.provider';
import { ForeignBankProvider } from './foreign-bank.provider';
import { Web3Provider } from '../web3/web3.provider';
import { PaymentProvider, ProviderName } from './payment-provider.interface';

/**
 * Universal Provider Factory (Gateway Strategy Abstraction Layer). Callers
 * ask for a rail by name and get back the same PaymentProvider interface
 * regardless of which network backs it — EthSwitch, Telebirr, M-PESA, a
 * foreign bank's Open Banking API, Chapa (aggregator fallback), Stripe
 * (international cards), or the Web3 escrow stub. This is what lets
 * SmartRoutingAiService fall back from a primary rail to Chapa without the
 * rest of the codebase ever branching on "which rail is this."
 */
@Injectable()
export class PaymentProviderFactory {
  private readonly registry: Record<ProviderName, PaymentProvider>;

  constructor(
    chapa: ChapaProvider,
    stripe: StripeProvider,
    ethswitch: EthSwitchProvider,
    telebirr: TelebirrProvider,
    mpesa: MpesaProvider,
    foreignBank: ForeignBankProvider,
    web3: Web3Provider,
  ) {
    this.registry = {
      CHAPA: chapa,
      STRIPE: stripe,
      ETHSWITCH: ethswitch,
      TELEBIRR: telebirr,
      MPESA: mpesa,
      FOREIGN_BANK: foreignBank,
      WEB3: web3,
    };
  }

  get(name: ProviderName): PaymentProvider {
    return this.registry[name];
  }
}
