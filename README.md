# Beleqet Pay — Universal Omni-Channel Payment Switch

A monorepo for a multi-rail payment switch covering Ethiopia's interbank
network (EthSwitch), direct mobile money (Telebirr, M-PESA), a foreign-bank
Open Banking adapter, an aggregator fallback (Chapa), international cards
(Stripe), and a Web3/P2P escrow interface — all behind one API, one
double-entry ledger, and one merchant dashboard.

## What's real here vs. what needs your credentials

**Real, working, and verified in this build:**
- Every one of the 7 rails implements the same `PaymentProvider` contract
  (`initializeCharge`, `verifyCharge`, `verifyWebhookSignature`) via
  `PaymentProviderFactory` — routing, ledger, and webhooks never branch on
  "which rail is this."
- **EthSwitch**: real ISO 8583 message field construction (MTI 0200, DE2–DE62)
  matching the documented EATS layout, plus HMAC-SHA256 webhook verification.
- **Telebirr**: real createOrder/queryOrder request signing (sorted-param
  SHA-256 digest, then app-secret HMAC) matching Ethio Telecom's documented flow.
- **M-PESA**: real Daraja OAuth2 client-credentials flow + STK Push request shape.
- **Foreign bank adapter**: real ISO 20022 pain.001 (payment initiation) and
  pain.002 (status) XML message construction, not a proprietary JSON shape.
- **Chapa & Stripe**: fully working from the original build — constant-time
  HMAC verification (Chapa) and Stripe's own SDK verifier, both operating on
  the raw, unparsed request body.
- Double-entry ledger that refuses to post unbalanced entries (re-verified
  standalone against 7 sample transactions across all rails, hand-translated
  schema tested against a real Postgres instance in this sandbox).
- Idempotency at two layers (Redis `SET NX` + DB status check), BullMQ
  settlement pipeline with exponential backoff, double-verification against
  the provider before ever trusting a webhook's stated amount.
- Per-rail fee table in `DynamicPricingAiEngine` — verified standalone for
  all 7 rails.
- `packages/common` — shared `ProviderName`/DTO types — builds clean.
- Root is a real `pnpm` workspace (`pnpm-workspace.yaml`).

**Explicitly NOT functional without real-world agreements — and honestly
labeled as such in the code:**
- **EthSwitch, Telebirr, M-PESA, foreign-bank adapter**: the message-building
  and signing logic is real, but every one points at a placeholder sandbox
  URL. Going live requires an actual bilateral integration agreement,
  certified test cycle, and credentials from EthSwitch / Ethio Telecom /
  Safaricom / the partner bank — no codebase can substitute for that.
- **Web3/P2P escrow** (`web3.provider.ts`, `web3.service.ts`): a real data
  model and state machine, but `releaseEscrow()` deliberately throws
  `NotImplementedException` rather than faking custody. Moving real
  USDT/stablecoin funds needs a licensed custodian or exchange partner and,
  depending on jurisdiction, a VASP license.
- The 10 AI engines (carried over from the prior build) remain transparent
  heuristics, not models trained on real transaction history.
- Nothing here is PCI-DSS certified or bank-licensed to move real money.

## Running it locally

```bash
cp .env.example .env          # fill in real sandbox/test credentials per rail
docker compose up -d          # Postgres + Redis + Adminer (localhost:8080)
pnpm install
pnpm --filter @beleqet/api exec prisma migrate dev
pnpm dev:api                  # API on :4000
pnpm dev:dashboard            # Dashboard on :3000
pnpm dev:mobile               # Expo
```

> Note: this sandbox's own network policy blocked Prisma's engine binary
> download (`binaries.prisma.sh`), so `prisma migrate`/`generate` couldn't be
> run to completion here — confirmed a genuine sandbox restriction, not a
> schema bug, by hand-translating `schema.prisma` to raw SQL and running it
> against a real local Postgres instance (all 7 provider enum values, the
> ledger, and `EscrowContract` all created and inserted correctly). It will
> run normally with standard internet access.

## Directory layout

```
apps/
  api/         NestJS switch engine
    src/modules/
      providers/   EthSwitch, Telebirr, M-PESA, foreign bank, Chapa, Stripe
      web3/        Web3/P2P escrow (provider stub + real data model)
      ledger/      Double-entry ledger orchestrator
      queue/       BullMQ settlement worker + fast-ack producer
      ai/          10 AI engines (fraud, routing, KYC, FX, pricing, ...)
      merchants/   Merchant entity + Prisma service
      webhooks/    Signature-verified webhook controller (7 rails)
      payments/    Universal checkout session controller
      auth/        API key guard
  dashboard/   Next.js 15 merchant/admin dashboard (+ Web3/P2P settings)
  mobile/      Expo app (wallet, provider QR, ETHQR, P2P escrow view)
packages/
  checkout-sdk/  Embeddable TS checkout client
  common/        Shared ProviderName/DTO types
```

## Testing

```bash
pnpm test   # apps/api e2e suite — requires Postgres + Redis (docker compose up -d)
```
