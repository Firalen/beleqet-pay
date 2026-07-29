import { CanActivate, ExecutionContext, Injectable, ForbiddenException, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PaymentProviderFactory } from '../../providers/provider.factory';
import { ProviderName } from '../../providers/payment-provider.interface';

export const RAIL_KEY = 'webhookRail';
/** Route decorator: @Rail('ETHSWITCH') marks which provider's signature check applies. */
export const Rail = (name: ProviderName) => SetMetadata(RAIL_KEY, name);

/**
 * Generic signature guard for any rail beyond Chapa/Stripe (which keep their
 * own dedicated guards for backwards compatibility). Looks up the rail
 * named by @Rail(...) on the route and delegates to that provider's own
 * verifyWebhookSignature — one guard, N rails, no duplicated HMAC code.
 */
@Injectable()
export class RailSignatureGuard implements CanActivate {
  constructor(private reflector: Reflector, private providers: PaymentProviderFactory) {}

  canActivate(context: ExecutionContext): boolean {
    const rail = this.reflector.get<ProviderName>(RAIL_KEY, context.getHandler());
    const req = context.switchToHttp().getRequest();
    const rawBody: Buffer | undefined = req.rawBody;
    const signature = req.headers['x-beleqet-signature'] as string | undefined;

    const provider = this.providers.get(rail);
    if (!rawBody || !provider.verifyWebhookSignature(rawBody, signature)) {
      throw new ForbiddenException(`Invalid ${rail} webhook signature`);
    }
    return true;
  }
}
