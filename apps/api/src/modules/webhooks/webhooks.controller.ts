import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { WebhooksService } from './webhooks.service';
import { ChapaSignatureGuard } from './guards/chapa-signature.guard';
import { StripeSignatureGuard } from './guards/stripe-signature.guard';
import { RailSignatureGuard, Rail } from './guards/rail-signature.guard';

@Controller('v1/webhooks')
export class WebhooksController {
  constructor(private webhooks: WebhooksService) {}

  @Post('chapa')
  @UseGuards(ChapaSignatureGuard)
  chapa(@Req() req: any, @Body() body: any) {
    return this.webhooks.handleVerifiedWebhook('CHAPA', body, req.ip);
  }

  @Post('stripe')
  @UseGuards(StripeSignatureGuard)
  stripe(@Req() req: any, @Body() body: any) {
    return this.webhooks.handleVerifiedWebhook('STRIPE', body, req.ip);
  }

  @Post('ethswitch')
  @Rail('ETHSWITCH')
  @UseGuards(RailSignatureGuard)
  ethswitch(@Req() req: any, @Body() body: any) {
    return this.webhooks.handleVerifiedWebhook('ETHSWITCH', body, req.ip);
  }

  @Post('telebirr')
  @Rail('TELEBIRR')
  @UseGuards(RailSignatureGuard)
  telebirr(@Req() req: any, @Body() body: any) {
    return this.webhooks.handleVerifiedWebhook('TELEBIRR', body, req.ip);
  }

  @Post('mpesa')
  @Rail('MPESA')
  @UseGuards(RailSignatureGuard)
  mpesa(@Req() req: any, @Body() body: any) {
    return this.webhooks.handleVerifiedWebhook('MPESA', body, req.ip);
  }

  @Post('foreign-bank')
  @Rail('FOREIGN_BANK')
  @UseGuards(RailSignatureGuard)
  foreignBank(@Req() req: any, @Body() body: any) {
    return this.webhooks.handleVerifiedWebhook('FOREIGN_BANK', body, req.ip);
  }

  @Post('web3')
  @Rail('WEB3')
  @UseGuards(RailSignatureGuard)
  web3(@Req() req: any, @Body() body: any) {
    return this.webhooks.handleVerifiedWebhook('WEB3', body, req.ip);
  }
}
