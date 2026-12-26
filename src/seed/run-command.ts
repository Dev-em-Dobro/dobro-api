import { Logger, Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

/** Sobe o módulo sem HTTP, roda o comando e define o exit code. */
export async function runCommand<T>(
  name: string,
  module: Type,
  service: Type<T>,
  run: (service: T) => Promise<unknown>,
): Promise<void> {
  const logger = new Logger(name);
  const app = await NestFactory.createApplicationContext(module, {
    logger: ['log', 'warn', 'error', 'debug'],
  });

  try {
    const summary = await run(app.get(service));
    logger.log(`Resumo: ${JSON.stringify(summary)}`);
  } catch (error) {
    logger.error(`${name} falhou`, error instanceof Error ? error.stack : String(error));
    process.exitCode = 1;
  } finally {
    await app.close();
  }
}
