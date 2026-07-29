import { INestApplication } from '@nestjs/common';
import { json } from 'express';

/**
 * Shared between main.ts and the e2e test bootstrap so the two never drift.
 *
 * Webhook signature verification needs the exact raw byte buffer Chapa/
 * Stripe signed, and a Node request stream can only be read once — reading
 * it in a separate "raw capture" middleware and then again in the JSON
 * parser throws "stream is not readable" on the second read. So raw bytes
 * are captured via body-parser's own `verify` hook (the same single read
 * that produces the parsed body), not a second independent stream reader.
 * Nest's default body parser is disabled by callers (`{ bodyParser: false }`)
 * so this is the only parser attached.
 */
export function configureApp(app: INestApplication): void {
  app.use(
    json({
      verify: (req: any, _res, buf: Buffer) => {
        if (req.originalUrl?.includes('/webhooks/')) {
          req.rawBody = buf;
        }
      },
    }),
  );
  app.enableCors({ origin: process.env.DASHBOARD_ORIGIN ?? '*' });
}
