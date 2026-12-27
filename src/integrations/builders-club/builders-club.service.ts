import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance, isAxiosError } from 'axios';
import { z } from 'zod';

import { EnvService } from '../../config/env.service';

// Uma página do aluno espera por esta resposta.
const TIMEOUT_MS = 5_000;
// Com o Builders fora do ar, não faz cada página esperar o tempo limite inteiro.
const PAUSE_AFTER_FAILURE_MS = 30_000;

const responseSchema = z.object({
  membro: z.boolean(),
  plano: z.enum(['free', 'pro', 'elite']).nullable(),
  nome: z.string().nullable(),
});

export interface BuildersMembership {
  isMember: boolean;
  plan: 'free' | 'pro' | 'elite' | null;
  name: string | null;
}

/** Pergunta à Comunidade Builders Club, que tem base própria, quem pode entrar lá e com qual plano. */
@Injectable()
export class BuildersClubService {
  private readonly logger = new Logger(BuildersClubService.name);
  private readonly http: AxiosInstance | null;
  private pausedUntil = 0;

  constructor(env: EnvService) {
    const apiKey = env.buildersClubApiKey;
    if (!apiKey) {
      this.http = null;
      this.logger.warn('BUILDERS_CLUB_API_KEY ausente — consulta ao Builders Club desabilitada');
      return;
    }
    this.http = axios.create({
      baseURL: env.buildersClubApiUrl,
      timeout: TIMEOUT_MS,
      // Um redirecionamento levaria a chave para outro endereço.
      maxRedirects: 0,
      headers: { Accept: 'application/json', 'x-api-key': apiKey },
    });
  }

  get isEnabled(): boolean {
    return this.http !== null;
  }

  /** null = sem resposta. Nunca é o mesmo que "não é membro". */
  async getMembership(email: string): Promise<BuildersMembership | null> {
    if (!this.http || Date.now() < this.pausedUntil) return null;

    try {
      const { data } = await this.http.post<unknown>('/api/integracoes/dobro-api/membro', {
        email,
      });
      const { membro, plano, nome } = responseSchema.parse(data);
      return { isMember: membro, plan: plano, name: nome };
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      // E-mail que nem o formato vale. Não é falha, e não pode pausar as consultas dos outros.
      if (status === 400) return { isMember: false, plan: null, name: null };

      this.pausedUntil = Date.now() + PAUSE_AFTER_FAILURE_MS;
      // Sem o corpo: ele traria o e-mail do aluno para o log.
      const reason = isAxiosError(error) ? (status ?? error.code) : 'resposta fora do contrato';
      this.logger.error(`Builders Club não respondeu (${reason})`);
      return null;
    }
  }
}
