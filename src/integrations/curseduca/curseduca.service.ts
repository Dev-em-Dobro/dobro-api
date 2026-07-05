import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance, isAxiosError } from 'axios';

import { EnvService } from '../../config/env.service';

import type {
  CurseducaContent,
  CurseducaGroup,
  CurseducaGroupMember,
  CurseducaLesson,
  CurseducaMember,
  CurseducaPaginated,
  CurseducaPlayerCaption,
  CurseducaPlayerVideo,
} from './curseduca.types';

@Injectable()
export class CurseducaService {
  private readonly logger = new Logger(CurseducaService.name);
  // Cliente para a "Contents/Lessons API" (clas.curseduca.pro).
  private readonly http: AxiosInstance;
  // Cliente para a "Members API" (prof.curseduca.pro), que tem outro host
  // mas usa as mesmas credenciais Bearer + api_key.
  private readonly membersHttp: AxiosInstance;
  private readonly playerHttp: AxiosInstance;
  private readonly pageSize: number;

  constructor(env: EnvService) {
    this.pageSize = env.cursedudaPageSize;

    // A Curseduca exige AMBOS os headers em /api/reports/*, /members e Cplayer:
    //   Authorization: Bearer <jwt>  (identifica o usuário)
    //   api_key: <key>               (identifica o tenant/aplicação)
    const commonHeaders = {
      Accept: 'application/json',
      Authorization: `Bearer ${env.cursedudaAccessToken}`,
      api_key: env.cursedudaApiKey,
    };

    this.http = axios.create({
      baseURL: env.cursedudaBaseUrl,
      timeout: 30_000,
      headers: commonHeaders,
    });

    this.membersHttp = axios.create({
      baseURL: env.cursedudaMembersBaseUrl,
      timeout: 30_000,
      headers: commonHeaders,
    });

    this.playerHttp = axios.create({
      baseURL: env.curseducaPlayerBaseUrl,
      timeout: 30_000,
      headers: {
        ...commonHeaders,
        'Content-Type': 'application/json',
        'x-csdc-src': 'web',
      },
    });

    this.logger.log(
      `Cliente Curseduca configurado (contents=${env.cursedudaBaseUrl}, members=${env.cursedudaMembersBaseUrl}, player=${env.curseducaPlayerBaseUrl})`,
    );
  }

  async listAllContents(): Promise<CurseducaContent[]> {
    return this.paginate<CurseducaContent>(this.http, '/api/reports/contents');
  }

  async listAllLessons(): Promise<CurseducaLesson[]> {
    return this.paginate<CurseducaLesson>(this.http, '/api/reports/lessons');
  }

  async listAllMembers(): Promise<CurseducaMember[]> {
    return this.paginate<CurseducaMember>(this.membersHttp, '/members');
  }

  async listAllGroups(): Promise<CurseducaGroup[]> {
    return this.paginate<CurseducaGroup>(this.membersHttp, '/groups');
  }

  async listMembersOfGroup(groupId: number): Promise<CurseducaGroupMember[]> {
    return this.paginate<CurseducaGroupMember>(
      this.membersHttp,
      `/groups/${groupId}/members`,
    );
  }

  async getPlayerVideo(videoUuid: string): Promise<CurseducaPlayerVideo> {
    try {
      const { data } = await this.playerHttp.get<CurseducaPlayerVideo>(
        `/videos/${videoUuid}`,
      );
      return data;
    } catch (error) {
      if (isAxiosError(error)) {
        const status = error.response?.status;
        const body = error.response?.data;
        this.logger.error(
          `Falha ao chamar Cplayer /videos/${videoUuid} (status=${status ?? 'n/a'}): ${JSON.stringify(body) || error.message}`,
        );
      }
      throw error;
    }
  }

  listPlayerCaptions(video: CurseducaPlayerVideo): CurseducaPlayerCaption[] {
    const fromRoot = video.captions ?? [];
    const fromWatch = video.watch?.captions ?? [];
    const merged = [...fromRoot, ...fromWatch];

    const byLanguage = new Map<string, CurseducaPlayerCaption>();
    for (const caption of merged) {
      if (!caption.file) {
        continue;
      }
      const existing = byLanguage.get(caption.language);
      if (!existing || caption.current) {
        byLanguage.set(caption.language, caption);
      }
    }

    return [...byLanguage.values()];
  }

  async downloadCaptionFile(fileUrl: string): Promise<string> {
    try {
      const { data } = await axios.get<string>(fileUrl, {
        timeout: 30_000,
        responseType: 'text',
        transformResponse: [(value) => value],
        headers: { Accept: 'text/vtt, text/plain, */*' },
      });
      return data;
    } catch (error) {
      if (isAxiosError(error)) {
        const status = error.response?.status;
        this.logger.error(
          `Falha ao baixar legenda ${fileUrl} (status=${status ?? 'n/a'})`,
        );
      }
      throw error;
    }
  }

  private async paginate<T>(client: AxiosInstance, path: string): Promise<T[]> {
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
      const page = await this.fetchPage<T>(client, path, offset, this.pageSize);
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
    client: AxiosInstance,
    path: string,
    offset: number,
    limit: number,
  ): Promise<CurseducaPaginated<T>> {
    try {
      const { data } = await client.get<CurseducaPaginated<T>>(path, {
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
