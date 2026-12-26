import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

import { Injectable, Logger } from '@nestjs/common';
import { readSheet } from 'read-excel-file/node';

import { EnvService } from '../../config/env.service';
import type { AccessGrant } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { formatDate, toCsv } from '../audit-access.rules';

import { curseducaYears, Finding, formatDays, Plan, planPurchase } from './history.rules';
import { HISTORY_REASON_PREFIX, HistoricPurchase } from './history.types';
import { readHubla } from './hubla.reader';
import { parseCsv } from './spreadsheet';
import { readTmb } from './tmb.reader';

const REPORTS_DIR = 'reports';
const CREATE_BATCH = 1000;
const NOT_LISTED: Finding[] = [
  'SEM_MUDANCA',
  'SO_REGISTRO',
  'BUILDERS',
  'ENCERRADA',
  'NAO_PAGA',
  'JA_NO_WEBHOOK',
];

interface PlannedPurchase extends Plan {
  purchase: HistoricPurchase;
  current: AccessGrant[];
  curseducaTerm?: string;
}

/** Traz as compras antigas dos arquivos exportados da Hubla e da TMB. */
@Injectable()
export class ImportHistoryService {
  private readonly logger = new Logger(ImportHistoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly env: EnvService,
  ) {}

  /** Sempre gera o relatório. Só grava com `apply`. */
  async run(folder: string, apply: boolean) {
    const now = new Date();
    const purchases = await this.readFolder(folder, now);
    const planned = await this.plan(purchases, now);
    await this.writeReports(planned);

    const count: Partial<Record<Finding, number>> = {};
    for (const { finding } of planned) count[finding] = (count[finding] ?? 0) + 1;

    const saved = apply && !this.env.dryRun ? await this.save(planned) : 'nada (use --apply)';
    return { compras: purchases.length, ...count, gravado: saved };
  }

  private async readFolder(folder: string, now: Date): Promise<HistoricPurchase[]> {
    const files = (await readdir(folder)).filter((f) => ['.xlsx', '.csv'].includes(extname(f)));
    const hubla: { file: string; table: unknown[][] }[] = [];
    const purchases: HistoricPurchase[] = [];

    for (const file of files) {
      const path = join(folder, file);
      const isCsv = extname(file) === '.csv';
      // As outras abas do arquivo da Hubla repetem vendas da primeira.
      const table: unknown[][] = isCsv
        ? parseCsv(await readFile(path, 'utf8'))
        : await readSheet(path, 1);
      const firstColumn = table[0]?.[0];
      if (firstColumn === 'ID da fatura') hubla.push({ file, table });
      else if (firstColumn === 'ID do Pedido') purchases.push(...readTmb(table, file));
      else throw new Error(`${file}: não é um arquivo conhecido da Hubla nem da TMB`);
    }
    if (files.length === 0) throw new Error(`Nenhum arquivo .xlsx ou .csv em ${folder}`);
    return [...readHubla(hubla, now), ...purchases];
  }

  private async plan(purchases: HistoricPurchase[], now: Date): Promise<PlannedPurchase[]> {
    const [refs, members, purchaseGrants] = await Promise.all([
      this.prisma.productExternalRef.findMany(),
      this.prisma.member.findMany({
        select: {
          email: true,
          status: true,
          accessGrants: { where: { source: 'CURSEDUCA' } },
        },
      }),
      this.prisma.accessGrant.findMany({ where: { source: { in: ['HUBLA', 'TMB'] } } }),
    ]);
    if (!refs.some((ref) => ref.source === 'HUBLA')) {
      throw new Error('Nenhuma oferta cadastrada. Rode `pnpm seed:products` antes.');
    }

    const byEmail = new Map(members.map((member) => [member.email, member]));
    const comparableProducts = new Set(
      refs.filter((ref) => ref.source === 'CURSEDUCA').map((ref) => ref.productId),
    );
    const byPurchase = new Map<string, AccessGrant[]>();
    for (const grant of purchaseGrants) {
      const key = `${grant.source}:${grant.externalId}`;
      byPurchase.set(key, [...(byPurchase.get(key) ?? []), grant]);
    }

    return purchases.map((purchase) => {
      const member = purchase.email ? byEmail.get(purchase.email) : undefined;
      const curseducaGrants = member?.accessGrants ?? [];
      const current = byPurchase.get(`${purchase.source}:${purchase.externalId}`) ?? [];
      const plan = planPurchase(purchase, {
        refs: refs.filter((ref) => ref.source === purchase.source),
        comparableProducts,
        member,
        curseducaGrants,
        current,
        now,
      });
      const productIds = plan.grants.map((g) => g.productId);
      const curseducaTerm = curseducaYears(purchase, curseducaGrants, productIds);
      return { ...plan, purchase, current, curseducaTerm };
    });
  }

  private async save(planned: PlannedPurchase[]) {
    const toSave = planned.filter(({ grants }) => grants.length > 0);
    const newMembers = new Map(
      toSave
        .filter(({ finding }) => finding === 'CONTA_NOVA')
        .map(({ purchase: { email, name } }) => [email!, { email: email!, name: name ?? email! }]),
    );
    const { count: contas } = await this.prisma.member.createMany({
      data: [...newMembers.values()],
      skipDuplicates: true,
    });
    const memberIds = new Map(
      (await this.prisma.member.findMany({ select: { id: true, email: true } })).map((m) => [
        m.email,
        m.id,
      ]),
    );

    let alterados = 0;
    const toCreate = [];
    for (const { purchase, grants, current } of toSave) {
      for (const grant of grants) {
        const saved = current.find((c) => c.productId === grant.productId);
        if (!saved) {
          const memberId = current[0]?.memberId ?? memberIds.get(purchase.email!)!;
          const { source, externalId } = purchase;
          toCreate.push({ ...grant, memberId, source, externalId });
          continue;
        }
        if (
          saved.status === grant.status &&
          saved.plan === grant.plan &&
          saved.expiresAt?.getTime() === grant.expiresAt?.getTime()
        ) {
          continue;
        }
        // A condição protege de um webhook que tenha chegado durante a importação.
        const { count } = await this.prisma.accessGrant.updateMany({
          where: { id: saved.id, statusReason: { startsWith: HISTORY_REASON_PREFIX } },
          data: {
            ...grant,
            ...(saved.status !== grant.status && { statusChangedAt: new Date() }),
          },
        });
        alterados += count;
      }
    }

    let acessos = 0;
    for (let i = 0; i < toCreate.length; i += CREATE_BATCH) {
      const { count } = await this.prisma.accessGrant.createMany({
        data: toCreate.slice(i, i + CREATE_BATCH),
        skipDuplicates: true,
      });
      acessos += count;
    }
    return { contas, acessos, alterados };
  }

  private async writeReports(planned: PlannedPurchase[]): Promise<void> {
    // Quem reembolsou e comprou de novo, ou renovou, tem outra compra valendo.
    const valid = planned.filter(
      ({ purchase, grants, expiresAt }) =>
        purchase.situation === 'PAID' &&
        grants.length > 0 &&
        (expiresAt === null || (expiresAt !== undefined && expiresAt > new Date())),
    );
    const validByEmail = new Map<string, Set<string>>();
    for (const { purchase } of valid) {
      const ids = validByEmail.get(purchase.email!) ?? new Set<string>();
      validByEmail.set(purchase.email!, ids.add(purchase.externalId));
    }
    const hasOther = ({ email, externalId }: HistoricPurchase) =>
      [...(validByEmail.get(email ?? '') ?? [])].some((id) => id !== externalId);

    const purchases = planned
      .filter(({ finding }) => !NOT_LISTED.includes(finding))
      .map(({ finding, purchase, expiresAt, curseduca }) => ({
        situacao: finding,
        email: purchase.email ?? '',
        plataforma: purchase.source,
        compra: purchase.externalId,
        data: formatDate(purchase.purchasedAt),
        oferta: purchase.label,
        vence_pela_compra: expiresAt === undefined ? '' : formatDate(expiresAt),
        vence_na_curseduca: curseduca ? formatDate(curseduca.expiresAt) : 'sem acesso',
        outra_compra_valida: hasOther(purchase) ? 'sim' : 'não',
      }))
      .sort((a, b) => a.situacao.localeCompare(b.situacao) || a.oferta.localeCompare(b.oferta));

    const byOffer = new Map<string, PlannedPurchase[]>();
    for (const item of planned.filter(({ purchase }) =>
      ['PAID', 'OVERDUE', 'RECURRING'].includes(purchase.situation),
    )) {
      const key = `${item.purchase.source};${item.purchase.label}`;
      byOffer.set(key, [...(byOffer.get(key) ?? []), item]);
    }
    const offers = [...byOffer.values()].map((items) => {
      const { source, label, accessDays } = items[0].purchase;
      const terms = new Map<string, number>();
      for (const { curseducaTerm } of items) {
        if (curseducaTerm) terms.set(curseducaTerm, (terms.get(curseducaTerm) ?? 0) + 1);
      }
      return {
        plataforma: source,
        oferta: label,
        compras: items.length,
        prazo_usado: accessDays === undefined ? 'SEM CADASTRO' : formatDays(accessDays),
        prazo_na_curseduca: [...terms]
          .sort((a, b) => b[1] - a[1])
          .map(([term, total]) => `${term}: ${total}`)
          .join(', '),
      };
    });

    await mkdir(REPORTS_DIR, { recursive: true });
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const files = [
      [
        `historico-compras-${stamp}.csv`,
        toCsv(purchases, [
          'situacao',
          'email',
          'plataforma',
          'compra',
          'data',
          'oferta',
          'vence_pela_compra',
          'vence_na_curseduca',
          'outra_compra_valida',
        ]),
      ],
      [
        `historico-ofertas-${stamp}.csv`,
        toCsv(offers, ['plataforma', 'oferta', 'compras', 'prazo_usado', 'prazo_na_curseduca']),
      ],
    ];
    for (const [name, content] of files) {
      const path = join(REPORTS_DIR, name);
      await writeFile(path, content, 'utf8');
      this.logger.log(`Relatório salvo em ${path}`);
    }
  }
}
