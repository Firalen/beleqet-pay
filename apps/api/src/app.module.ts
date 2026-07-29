import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { PaymentsModule } from './modules/payments/payments.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { LedgerModule } from './modules/ledger/ledger.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { QueuesModule } from './modules/queue/queues.module';
import { AiModule } from './modules/ai/ai.module';
import { MerchantsModule } from './modules/merchants/merchants.module';
import { AuthModule } from './modules/auth/auth.module';
import { Web3Module } from './modules/web3/web3.module';

@Module({
  imports: [
    AuthModule,
    MerchantsModule,
    LedgerModule,
    QueuesModule,
    PaymentsModule,
    WebhooksModule,
    SubscriptionsModule,
    AiModule,
    Web3Module,
  ],
  controllers: [HealthController],
})
export class AppModule {}
