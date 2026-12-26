import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import { EnvService } from '../config/env.service';
import { PrismaClient } from '../generated/prisma/client';

// O driver `pg` não tem timeout de conexão por padrão. Sem isso, uma falha de
// rede deixaria a requisição pendurada em vez de devolver erro.
const CONNECTION_TIMEOUT_MS = 10_000;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(env: EnvService) {
    super({
      adapter: new PrismaPg({
        connectionString: env.databaseUrl,
        connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
      }),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Prisma conectado ao banco de dados');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
