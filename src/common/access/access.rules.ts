import type { AccessGrant, Member } from '../../generated/prisma/client';

export type GrantForAccess = Pick<
  AccessGrant,
  'productId' | 'plan' | 'status' | 'startsAt' | 'expiresAt'
>;

export interface ProductAccess {
  productId: number;
  // Níveis liberados no produto (ex.: ["elite"]). Vazio quando não há níveis.
  plans: string[];
  // Quando o acesso termina. null = sem expiração.
  expiresAt: Date | null;
}

export function isGrantInEffect(grant: GrantForAccess, now: Date): boolean {
  if (grant.status !== 'ACTIVE') return false;
  if (grant.startsAt > now) return false;
  return grant.expiresAt === null || grant.expiresAt > now;
}

/**
 * O Builders Club tem plataforma própria. Se ela já respondeu sobre o aluno, a
 * resposta vale mais que as compras registradas aqui: foi lá que o acesso foi
 * liberado à mão, encerrado ou mudou de nível.
 */
export function withBuildersClubAnswer<T extends Pick<AccessGrant, 'productId' | 'source'>>(
  grants: T[],
): T[] {
  const answered = new Set(
    grants.filter((g) => g.source === 'BUILDERS_CLUB').map((g) => g.productId),
  );
  return grants.filter((g) => g.source === 'BUILDERS_CLUB' || !answered.has(g.productId));
}

/**
 * Produtos que o aluno pode acessar agora.
 *
 * Basta um acesso valendo para liberar o produto. Havendo mais de um, vale a
 * expiração mais distante, e um acesso sem expiração ganha de qualquer data.
 */
export function resolveProductAccess(
  member: Pick<Member, 'status'>,
  grants: GrantForAccess[],
  now: Date = new Date(),
): ProductAccess[] {
  if (member.status !== 'ACTIVE') return [];

  const byProduct = new Map<number, ProductAccess>();

  for (const grant of grants) {
    if (!isGrantInEffect(grant, now)) continue;

    const current = byProduct.get(grant.productId);
    if (!current) {
      byProduct.set(grant.productId, {
        productId: grant.productId,
        plans: grant.plan ? [grant.plan] : [],
        expiresAt: grant.expiresAt,
      });
      continue;
    }

    if (grant.plan && !current.plans.includes(grant.plan)) current.plans.push(grant.plan);
    current.expiresAt = latestExpiration(current.expiresAt, grant.expiresAt);
  }

  return [...byProduct.values()];
}

function latestExpiration(a: Date | null, b: Date | null): Date | null {
  if (a === null || b === null) return null;
  return a > b ? a : b;
}
