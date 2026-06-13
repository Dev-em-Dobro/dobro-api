import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance, isAxiosError } from 'axios';

import { EnvService } from '../../config/env.service';

import type {
  CurseducaContent,
  CurseducaLesson,
  CurseducaPaginated,
} from './curseduca.types';

@Injectable()
export class CurseducaService {
  private readonly logger = new Logger(CurseducaService.name);
  private readonly http: AxiosInstance;
  private readonly pageSize: number;

  constructor(env: EnvService) {
    this.pageSize = env.cursedudaPageSize;

    // A Curseduca exige AMBOS os headers em /api/reports/*:
    //   Authorization: Bearer <jwt>  (identifica o usuário)
    //   api_key: <key>               (identifica o tenant/aplicação)
    this.http = axios.create({
      baseURL: env.cursedudaBaseUrl,
      timeout: 30_000,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${env.cursedudaAccessToken}`,
        api_key: env.cursedudaApiKey,
      },
    });

    this.logger.log('Cliente Curseduca configurado (auth=Bearer + api_key)');
  }

  async listAllContents(): Promise<CurseducaContent[]> {
    return this.paginate<CurseducaContent>('/api/reports/contents');
  }

  async listAllLessons(): Promise<CurseducaLesson[]> {
    return this.paginate<CurseducaLesson>('/api/reports/lessons');
  }

  private async paginate<T>(path: string): Promise<T[]> {
    const acc: T[] = [];
    let offset = 0;
    let hasMore = true;
    let pageIndex = 0;
    let totalCount: number | undefined;

    while (hasMore) {
      pageIndex += 1;
      this.logger.log(
        `Buscando ${path} (page ${pageIndex}, offset=${offset}, limit=${this.pageSize})`,
      );
      const page = await this.fetchPage<T>(path, offset, this.pageSize);
      acc.push(...page.data);

      // A Curseduca usa `hasMore` em alguns endpoints e `hasmore` em outros.
      const apiHasMore = page.metadata?.hasMore ?? page.metadata?.hasmore;
      totalCount = page.metadata?.totalCount ?? totalCount;
      hasMore = Boolean(apiHasMore) && page.data.length > 0;
      offset += page.data.length || this.pageSize;
    }

    const totalSuffix = totalCount === undefined ? '' : ` (totalCount=${totalCount})`;
    this.logger.log(`Total recebido de ${path}: ${acc.length} item(ns)${totalSuffix}`);

    if (totalCount !== undefined && acc.length < totalCount) {
      this.logger.warn(
        `Pagina\u00e7\u00e3o de ${path} terminou em ${acc.length}/${totalCount} — verifique se hasMore foi retornado corretamente.`,
      );
    }

    return acc;
  }

  private async fetchPage<T>(
    path: string,
    offset: number,
    limit: number,
  ): Promise<CurseducaPaginated<T>> {
    try {
      const { data } = await this.http.get<CurseducaPaginated<T>>(path, {
        params: { limit, offset },
      });
      return data;
    } catch (error) {
      if (isAxiosError(error)) {
        const status = error.response?.status;
        const body = error.response?.data;
        this.logger.error(
          `Falha ao chamar ${path} (status=${status ?? 'n/a'}): ${JSON.stringify(body) || error.message}`,
        );
      }
      throw error;
    }
  }
}
