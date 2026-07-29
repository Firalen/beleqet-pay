import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { Web3Service } from './web3.service';
import { ApiKeyGuard } from '../auth/api-key.guard';

@Controller('v1/web3/escrow')
@UseGuards(ApiKeyGuard)
export class Web3Controller {
  constructor(private web3: Web3Service) {}

  @Post()
  create(@Req() req: any, @Body() body: { counterpartyRef: string; amount: string; asset: string }) {
    return this.web3.createEscrow({ merchantId: req.merchantId, ...body });
  }

  @Get()
  list(@Req() req: any) {
    return this.web3.listEscrows(req.merchantId);
  }
}
