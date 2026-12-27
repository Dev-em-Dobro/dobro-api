import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from './env';

@Injectable()
export class EnvService {
  constructor(private readonly configService: ConfigService<Env, true>) {}

  get<T extends keyof Env>(key: T): Env[T] {
    return this.configService.get(key, { infer: true });
  }

  get port(): number {
    return this.get('PORT');
  }

  get databaseUrl(): string {
    return this.get('DOBRO_API_DATABASE_URL');
  }

  get apiKeys(): string[] {
    return this.get('DOBRO_API_KEYS');
  }

  get cursedudaBaseUrl(): string {
    return this.get('CURSEDUCA_BASE_URL');
  }

  get cursedudaMembersBaseUrl(): string {
    return this.get('CURSEDUCA_MEMBERS_BASE_URL');
  }

  get cursedudaApiKey(): string {
    return this.get('CURSEDUCA_API_KEY');
  }

  get cursedudaAccessToken(): string {
    return this.get('CURSEDUCA_ACCESS_TOKEN');
  }

  get cursedudaPageSize(): number {
    return this.get('CURSEDUCA_PAGE_SIZE');
  }

  get curseducaPlayerBaseUrl(): string {
    return this.get('CURSEDUCA_PLAYER_BASE_URL');
  }

  get hublaWebhookToken(): string | undefined {
    return this.get('HUBLA_WEBHOOK_TOKEN');
  }

  get tmbWebhookToken(): string | undefined {
    return this.get('TMB_WEBHOOK_TOKEN');
  }

  get buildersClubApiUrl(): string {
    return this.get('BUILDERS_CLUB_API_URL');
  }

  get buildersClubApiKey(): string | undefined {
    return this.get('BUILDERS_CLUB_API_KEY');
  }

  get dryRun(): boolean {
    return this.get('DRY_RUN') ?? false;
  }

  get pandaVideoApiUrl(): string {
    return this.get('PANDA_VIDEO_API_URL');
  }

  get pandaVideoApiKey(): string | undefined {
    return this.get('PANDA_VIDEO_API_KEY');
  }
}
