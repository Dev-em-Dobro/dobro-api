import './dry-run-flag';
import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { SeedSubtitlesModule } from './seed-subtitles.module';
import { SeedSubtitlesService } from './seed-subtitles.service';

async function main(): Promise<void> {
  const logger = new Logger('SeedSubtitles');
  const app = await NestFactory.createApplicationContext(SeedSubtitlesModule, {
    logger: ['log', 'warn', 'error', 'debug'],
  });

  try {
    const seedService = app.get(SeedSubtitlesService);
    const stats = await seedService.run();
    logger.log(`Resumo: ${JSON.stringify(stats)}`);
  } catch (error) {
    logger.error('Seed de legendas falhou', error instanceof Error ? error.stack : String(error));
    process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main();
