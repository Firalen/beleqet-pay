import { Injectable, NotImplementedException } from '@nestjs/common';
import { PrismaService } from '../merchants/prisma.service';

/**
 * P2P escrow lifecycle — data-model and state-machine logic only.
 * Actual fund locking/release needs the custodian integration described
 * in web3.provider.ts; this service manages the EscrowContract record's
 * state honestly (throws rather than pretending to move funds).
 */
@Injectable()
export class Web3Service {
  constructor(private prisma: PrismaService) {}

  async createEscrow(input: { merchantId: string; counterpartyRef: string; amount: string; asset: string }) {
    return this.prisma.escrowContract.create({
      data: {
        merchantId: input.merchantId,
        counterpartyRef: input.counterpartyRef,
        amount: input.amount,
        asset: input.asset,
        status: 'AWAITING_DEPOSIT',
      },
    });
  }

  async releaseEscrow(_escrowId: string): Promise<never> {
    throw new NotImplementedException(
      'Escrow release requires a licensed custodian integration — not implemented in this scaffold.',
    );
  }

  listEscrows(merchantId: string) {
    return this.prisma.escrowContract.findMany({ where: { merchantId } });
  }
}
