import './dry-run-flag';
import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { SeedModule } from './seed.module';
import { SeedService } from './seed.service';

async function main(): Promise<void> {
  const logger = new Logger('Seed');
  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: ['log', 'warn', 'error', 'debug'],
  });

  try {
    const seedService = app.get(SeedService);
    const stats = await seedService.run();
    logger.log(`Resumo: ${JSON.stringify(stats)}`);
  } catch (error) {
    logger.error('Seed falhou', error instanceof Error ? error.stack : String(error));
    process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main();
