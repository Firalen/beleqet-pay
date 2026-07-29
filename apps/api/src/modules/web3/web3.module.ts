import { Module } from '@nestjs/common';
import { Web3Provider } from './web3.provider';
import { Web3Service } from './web3.service';
import { Web3Controller } from './web3.controller';
import { MerchantsModule } from '../merchants/merchants.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [MerchantsModule, AuthModule],
  providers: [Web3Provider, Web3Service],
  controllers: [Web3Controller],
  exports: [Web3Provider, Web3Service],
})
export class Web3Module {}
