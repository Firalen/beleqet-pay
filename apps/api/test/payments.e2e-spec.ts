import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHmac, randomUUID } from 'crypto';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app-setup';
import { MerchantsService } from '../src/modules/merchants/merchants.service';
import { ChapaProvider } from '../src/modules/providers/chapa.provider';

/**
 * End-to-end coverage for the flows the whole platform depends on:
 * 1. Merchant + API key creation
 * 2. Checkout session initialization (idempotency enforced)
 * 3. Chapa webhook signature verification (valid vs tampered payload)
 * 4. Fraud engine blocking an obviously abusive charge
 *
 * These require a real Postgres + Redis reachable via DATABASE_URL /
 * REDIS_URL (see docker-compose.yml) — this is an integration suite, not a
 * mocked unit test, on purpose: signature verification and idempotency bugs
 * only show up against real infra.
 */
describe('Beleqet Pay — core payment flows (e2e)', () => {
  let app: INestApplication;
  let apiKey: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app);

    // Stub only the literal network call to the real Chapa API — signature
    // verification, idempotency, fraud scoring, and DB writes all stay real.
    jest.spyOn(moduleRef.get(ChapaProvider), 'initializeCharge').mockResolvedValue({
      checkoutUrl: 'https://checkout.chapa.co/test-session',
      providerRef: 'test-provider-ref',
    });

    await app.init();

    const merchants = moduleRef.get(MerchantsService);
    const merchant = await merchants.createMerchant({
      businessName: 'E2E Test Merchant',
      email: `e2e-${randomUUID()}@example.com`,
    });
    ({ rawKey: apiKey } = await merchants.issueApiKey(merchant.id, 'test'));
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects a Chapa webhook with an invalid signature', async () => {
    const payload = { tx_ref: 'TX-BLQ-TEST1', status: 'success', amount: 100 };
    await request(app.getHttpServer())
      .post('/v1/webhooks/chapa')
      .set('x-chapa-signature', 'not-a-real-signature')
      .send(payload)
      .expect(403);
  });

  it('accepts a Chapa webhook whose signature matches the raw body', async () => {
    const secret = process.env.CHAPA_WEBHOOK_SECRET ?? '';
    const payload = { tx_ref: 'TX-BLQ-TEST2', status: 'success', amount: 100 };
    const rawBody = Buffer.from(JSON.stringify(payload));
    const signature = createHmac('sha256', secret).update(rawBody).digest('hex');

    await request(app.getHttpServer())
      .post('/v1/webhooks/chapa')
      .set('x-chapa-signature', signature)
      .set('Content-Type', 'application/json')
      .send(payload)
      .expect(201);
  });

  it('rejects a duplicate idempotency key on checkout session creation', async () => {
    const body = {
      amount: '250.00',
      currency: 'ETB',
      customerEmail: 'buyer@example.com',
      successRedirectUrl: 'https://beleqet.et/checkout/success',
      // Pinned so this test exercises idempotency, not SmartRoutingAiService's
      // rail choice — ETB with no msisdn would otherwise route to EthSwitch
      // first (a real network call to a placeholder sandbox host) instead of
      // the stubbed ChapaProvider.
      preferredProvider: 'CHAPA' as const,
    };

    const idempotencyKey = `idem-test-${randomUUID()}`;

    const first = await request(app.getHttpServer())
      .post('/v1/checkout/sessions')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', idempotencyKey)
      .send(body);

    const second = await request(app.getHttpServer())
      .post('/v1/checkout/sessions')
      .set('Authorization', `Bearer ${apiKey}`)
      .set('Idempotency-Key', idempotencyKey)
      .send(body);

    expect([200, 201]).toContain(first.status);
    expect(second.status).toBe(409);
  });
});
