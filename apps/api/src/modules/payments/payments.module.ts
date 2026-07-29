import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { ChapaProvider } from '../providers/chapa.provider';
import { StripeProvider } from '../providers/stripe.provider';
import { EthSwitchProvider } from '../providers/ethswitch.provider';
import { TelebirrProvider } from '../providers/telebirr.provider';
import { MpesaProvider } from '../providers/mpesa.provider';
import { ForeignBankProvider } from '../providers/foreign-bank.provider';
import { PaymentProviderFactory } from '../providers/provider.factory';
import { MerchantsModule } from '../merchants/merchants.module';
import { AuthModule } from '../auth/auth.module';
import { AiModule } from '../ai/ai.module';
import { Web3Module } from '../web3/web3.module';

const ALL_PROVIDERS = [ChapaProvider, StripeProvider, EthSwitchProvider, TelebirrProvider, MpesaProvider, ForeignBankProvider];

@Module({
  imports: [MerchantsModule, AuthModule, AiModule, Web3Module],
  controllers: [PaymentsController],
  providers: [PaymentsService, ...ALL_PROVIDERS, PaymentProviderFactory],
  exports: [PaymentProviderFactory, ...ALL_PROVIDERS],
})
export class PaymentsModule {}
