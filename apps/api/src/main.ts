import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve(__dirname, '../../../.env') });

import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app-setup';

async function bootstrap() {
  // bodyParser: false — Nest's default parser would otherwise consume the
  // request stream before configureApp's raw-capture middleware runs.
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  configureApp(app);

  const port = process.env.PORT ?? 4000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`[beleqet-pay-api] listening on :${port}`);
}

bootstrap();
