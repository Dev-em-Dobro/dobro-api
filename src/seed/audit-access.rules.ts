import type { CurseducaAccessSnapshot } from './curseduca-access.loader';
import { normalizeEmail, toMemberStatus } from './curseduca-access.rules';

export interface ExpectedAccess {
  // null = sem vencimento.
  expiresAt: Date | null;
  groups: string[];
}

export type Divergence =
  // Tem na Curseduca e não tem aqui: o aluno seria bloqueado na virada.
  | 'FALTA_ACESSO'
  // Tem aqui e não tem na Curseduca: acesso liberado indevidamente.
  | 'ACESSO_A_MAIS'
  | 'DATA_DIFERENTE';

export interface AccessDivergence {
  type: Divergence;
  email: string;
  product: string;
  curseduca: string;
  dobro: string;
  groups: string;
}

export type AccessByProduct = Map<string, { expiresAt: Date | null }>;

/**
 * O que cada aluno pode acessar segundo a Curseduca: e-mail → produto → acesso.
 *
 * Usa `hasAccess`, que é a resposta da própria Curseduca, e não a regra da
 * importação. Se as duas usassem a mesma regra, um erro nela passaria batido.
 */
export function expectedAccess(
  snapshot: CurseducaAccessSnapshot,
  productsByGroup: Map<string, string[]>,
): Map<string, Map<string, ExpectedAccess>> {
  const activeIds = new Set(
    snapshot.members.filter((m) => toMemberStatus(m.situation) === 'ACTIVE').map((m) => m.id),
  );
  const result = new Map<string, Map<string, ExpectedAccess>>();

  for (const { group, links } of snapshot.groups) {
    const products = productsByGroup.get(String(group.id)) ?? [];
    for (const link of links) {
      if (!link.hasAccess || !activeIds.has(link.id)) continue;

      const lifetime = group.expirationType === 'LIFETIME' || !link.accessExpiresAt;
      const expiresAt = lifetime ? null : new Date(link.accessExpiresAt!);
      const email = normalizeEmail(link.email) || `sem e-mail (id ${link.id})`;
      const byProduct = result.get(email) ?? new Map<string, ExpectedAccess>();
      result.set(email, byProduct);

      for (const product of products) {
        const current = byProduct.get(product);
        if (!current) {
          byProduct.set(product, { expiresAt, groups: [String(group.id)] });
          continue;
        }
        current.groups.push(String(group.id));
        if (current.expiresAt && (!expiresAt || expiresAt > current.expiresAt)) {
          current.expiresAt = expiresAt;
        }
      }
    }
  }
  return result;
}

export function compareAccess(
  expected: Map<string, Map<string, ExpectedAccess>>,
  actual: Map<string, AccessByProduct>,
): AccessDivergence[] {
  const divergences: AccessDivergence[] = [];

  for (const [email, products] of expected) {
    for (const [product, { expiresAt, groups }] of products) {
      const local = actual.get(email)?.get(product);
      const base = { email, product, curseduca: formatDate(expiresAt), groups: groups.join(' ') };
      if (!local) {
        divergences.push({ ...base, type: 'FALTA_ACESSO', dobro: 'sem acesso' });
      } else if (local.expiresAt?.getTime() !== expiresAt?.getTime()) {
        divergences.push({
          ...base,
          type: 'DATA_DIFERENTE',
          dobro: formatDate(local.expiresAt),
        });
      }
    }
  }

  for (const [email, products] of actual) {
    for (const [product, { expiresAt }] of products) {
      if (expected.get(email)?.has(product)) continue;
      divergences.push({
        type: 'ACESSO_A_MAIS',
        email,
        product,
        curseduca: 'sem acesso',
        dobro: formatDate(expiresAt),
        groups: '',
      });
    }
  }
  return divergences;
}

export function formatDate(date: Date | null): string {
  return date ? date.toISOString().slice(0, 10) : 'sem vencimento';
}

/** CSV com `;` e BOM, que o Excel em português abre direto. */
export function toCsv<T extends object>(rows: T[], columns: (keyof T & string)[]): string {
  const cell = (value: unknown) => {
    const text = String(value ?? '');
    // Evita que o Excel execute como fórmula um valor vindo de fora.
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [columns, ...rows.map((row) => columns.map((column) => row[column]))];
  return '\uFEFF' + lines.map((line) => line.map(cell).join(';')).join('\r\n') + '\r\n';
}
