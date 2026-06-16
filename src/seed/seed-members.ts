import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { SeedMembersModule } from './seed-members.module';
import { SeedMembersService } from './seed-members.service';

async function main(): Promise<void> {
  const logger = new Logger('SeedMembers');
  const app = await NestFactory.createApplicationContext(SeedMembersModule, {
    logger: ['log', 'warn', 'error', 'debug'],
  });

  try {
    const seedService = app.get(SeedMembersService);
    const stats = await seedService.run();
    logger.log(`Resumo: ${JSON.stringify(stats)}`);
  } catch (error) {
    logger.error(
      'Seed de alunos falhou',
      error instanceof Error ? error.stack : String(error),
    );
    process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main();
