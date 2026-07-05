import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance, isAxiosError } from 'axios';

import { EnvService } from '../../config/env.service';

import type {
  PandaSubtitleInfo,
  PandaSubtitleInfosResponse,
  PandaVideoProperties,
} from './panda.types';

@Injectable()
export class PandaVideoService {
  private readonly logger = new Logger(PandaVideoService.name);
  private readonly http: AxiosInstance | null;

  constructor(env: EnvService) {
    const apiKey = env.pandaVideoApiKey;
    if (!apiKey) {
      this.http = null;
      this.logger.warn('PANDA_VIDEO_API_KEY ausente — integração Panda desabilitada');
      return;
    }

    this.http = axios.create({
      baseURL: env.pandaVideoApiUrl,
      timeout: 30_000,
      headers: {
        Accept: 'application/json',
        Authorization: apiKey,
      },
    });

    this.logger.log(`Cliente Panda Video configurado (${env.pandaVideoApiUrl})`);
  }

  /**
   * O filePath da Curseduca traz o `video_external_id` (UUID na URL do CDN).
   * A API de legendas usa o `id` interno — resolvemos via GET /videos/{uuid}?external_id.
   */
  async resolveInternalVideoId(videoExternalId: string): Promise<string | null> {
    try {
      const { data } = await this.request<PandaVideoProperties>(
        'GET',
        `/videos/${videoExternalId}`,
        { params: { external_id: true } },
      );
      return data.id ?? null;
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  }

  async listSubtitleInfos(internalVideoId: string): Promise<PandaSubtitleInfo[]> {
    const { data } = await this.request<PandaSubtitleInfosResponse>(
      'GET',
      `/subtitles/${internalVideoId}`,
    );
    return data.subtitles ?? [];
  }

  async getSubtitleContent(internalVideoId: string, srclang: string): Promise<string> {
    const { data } = await this.request<string>('GET', `/subtitles/${internalVideoId}/${srclang}`, {
      responseType: 'text',
      transformResponse: [(value) => value],
      headers: { Accept: 'text/vtt, text/plain, application/json' },
    });

    if (typeof data === 'string') {
      return data;
    }

    if (data && typeof data === 'object' && 'content' in data) {
      const content = (data as { content: unknown }).content;
      return typeof content === 'string' ? content : JSON.stringify(content);
    }

    return JSON.stringify(data);
  }

  private async request<T>(
    method: 'GET' | 'POST',
    path: string,
    config?: Parameters<AxiosInstance['get']>[1],
  ): Promise<{ data: T }> {
    if (!this.http) {
      throw new Error('PANDA_VIDEO_API_KEY não configurada');
    }

    try {
      return await this.http.request<T>({ method, url: path, ...config });
    } catch (error) {
      if (isAxiosError(error)) {
        const status = error.response?.status;
        const body = error.response?.data;
        this.logger.error(
          `Falha ao chamar Panda ${path} (status=${status ?? 'n/a'}): ${JSON.stringify(body) || error.message}`,
        );
      }
      throw error;
    }
  }
}
