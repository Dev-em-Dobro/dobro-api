import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Logger,
  Post,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createHash, timingSafeEqual } from 'node:crypto';

import { Public } from '../../auth/public.decorator';
import { EnvService } from '../../config/env.service';
import { PrismaService } from '../../prisma/prisma.service';

import { interpretHubla } from './hubla.interpreter';
import { PurchaseAccessService, PurchaseResult } from './purchase-access.service';
import type { Interpretation, PurchaseEvent } from './purchase-event';
import { interpretTmb } from './tmb.interpreter';

/**
 * Avisos de compra. Usam o token da própria plataforma, e não a `x-api-key`.
 *
 * Responde 200 também ao que ignoramos, senão a plataforma ficaria reenviando.
 * Erro nosso responde 500, para que ela tente de novo.
 */
@ApiTags('Webhooks')
@Public()
@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    private readonly env: EnvService,
    private readonly prisma: PrismaService,
    private readonly purchases: PurchaseAccessService,
  ) {}

  @Post('hubla')
  @HttpCode(200)
  @ApiOperation({ summary: 'Compras, atrasos, reembolsos e fim de acesso da Hubla' })
  async hubla(
    @Body() payload: unknown,
    @Headers('x-hubla-token') token?: string,
    @Headers('x-hubla-sandbox') sandbox?: string,
  ): Promise<PurchaseResult> {
    assertToken(token, this.env.hublaWebhookToken);
    return this.process('HUBLA', payload, () =>
      // O teste da Hubla manda um comprador fictício.
      sandbox === 'true' ? { ignored: 'aviso de teste' } : interpretHubla(payload),
    );
  }

  @Post('tmb')
  @HttpCode(200)
  @ApiOperation({ summary: 'Vendas, inadimplência e cancelamentos da TMB' })
  async tmb(
    @Body() payload: unknown,
    @Headers('x-tmb-token') token?: string,
  ): Promise<PurchaseResult> {
    assertToken(token, this.env.tmbWebhookToken);
    return this.process('TMB', payload, () => interpretTmb(payload));
  }

  private async process(
    source: PurchaseEvent['source'],
    payload: unknown,
    interpret: () => Interpretation,
  ): Promise<PurchaseResult> {
    const type = (payload as { type?: unknown } | undefined)?.type;
    const log = { source, type: typeof type === 'string' ? type.slice(0, 100) : null };
    let externalId: string | null = null;

    try {
      const interpretation = interpret();
      let result: PurchaseResult;
      if ('ignored' in interpretation) {
        result = { applied: false, detail: interpretation.ignored };
      } else if ('installment' in interpretation) {
        externalId = interpretation.installment.externalId;
        result = await this.purchases.applyInstallment(interpretation.installment);
      } else {
        externalId = interpretation.event.externalId;
        result = await this.purchases.apply(interpretation.event);
      }
      await this.prisma.webhookEvent.create({
        data: {
          ...log,
          externalId,
          outcome: result.applied ? 'APPLIED' : 'IGNORED',
          detail: result.detail,
        },
      });
      return result;
    } catch (error) {
      this.logger.error(`Webhook ${source} falhou`, error instanceof Error ? error.stack : error);
      await this.prisma.webhookEvent
        .create({ data: { ...log, externalId, outcome: 'FAILED' } })
        .catch(() => undefined);
      throw error;
    }
  }
}

function assertToken(received: string | undefined, expected: string | undefined): void {
  if (!expected) throw new ServiceUnavailableException('Webhook não configurado');
  const hash = (value: string) => createHash('sha256').update(value).digest();
  if (!received || !timingSafeEqual(hash(received), hash(expected))) {
    throw new UnauthorizedException('Token inválido');
  }
}
