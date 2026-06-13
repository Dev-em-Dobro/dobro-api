import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { EnvService } from './config/env.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const env = app.get(EnvService);
  const port = env.port;

  await app.listen(port);
  Logger.log(`Dobro API rodando em http://localhost:${port}`, 'Bootstrap');
}

bootstrap();
