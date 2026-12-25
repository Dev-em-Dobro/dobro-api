import { GrantForAccess, resolveProductAccess } from './access.rules';

const NOW = new Date('2027-01-15T12:00:00Z');
const PAST = new Date('2026-01-01T00:00:00Z');
const SOON = new Date('2027-02-01T00:00:00Z');
const LATER = new Date('2027-12-31T00:00:00Z');

const DEVQUEST = 1;
const BUILDERS = 2;
const active = { status: 'ACTIVE' } as const;

function grant(overrides: Partial<GrantForAccess> = {}): GrantForAccess {
  return {
    productId: DEVQUEST,
    plan: null,
    status: 'ACTIVE',
    startsAt: PAST,
    expiresAt: null,
    ...overrides,
  };
}

describe('resolveProductAccess', () => {
  it('não libera nada sem acessos', () => {
    expect(resolveProductAccess(active, [], NOW)).toEqual([]);
  });

  it('libera somente os produtos que o aluno tem', () => {
    const result = resolveProductAccess(active, [grant({ expiresAt: LATER })], NOW);
    expect(result).toEqual([{ productId: DEVQUEST, plans: [], expiresAt: LATER }]);
  });

  it.each([
    ['suspenso', { status: 'SUSPENDED' as const }],
    ['revogado', { status: 'REVOKED' as const }],
    ['expirado', { expiresAt: PAST }],
    ['expirando exatamente agora', { expiresAt: NOW }],
    ['ainda não iniciado', { startsAt: SOON }],
  ])('não libera acesso %s', (_case, overrides) => {
    expect(resolveProductAccess(active, [grant(overrides)], NOW)).toEqual([]);
  });

  it('bloqueia tudo quando o aluno está inativo', () => {
    expect(resolveProductAccess({ status: 'INACTIVE' }, [grant()], NOW)).toEqual([]);
  });

  it('mantém o produto quando só uma de duas compras foi reembolsada', () => {
    const result = resolveProductAccess(
      active,
      [grant({ status: 'REVOKED' }), grant({ expiresAt: LATER })],
      NOW,
    );
    expect(result).toEqual([{ productId: DEVQUEST, plans: [], expiresAt: LATER }]);
  });

  it.each([
    ['a mais distante', [SOON, LATER], LATER],
    ['a mais distante, em qualquer ordem', [LATER, SOON], LATER],
    ['sem expiração quando uma compra é vitalícia', [LATER, null], null],
    ['sem expiração quando a vitalícia vem primeiro', [null, LATER], null],
  ])('com várias compras, a expiração é %s', (_case, dates, expected) => {
    const grants = dates.map((expiresAt) => grant({ expiresAt }));
    expect(resolveProductAccess(active, grants, NOW)[0].expiresAt).toEqual(expected);
  });

  it('ignora a data e o nível de compras que não valem mais', () => {
    const grants = [
      grant({ productId: BUILDERS, plan: 'elite', status: 'REVOKED' }),
      grant({ productId: BUILDERS, plan: 'pro', expiresAt: SOON }),
    ];
    expect(resolveProductAccess(active, grants, NOW)).toEqual([
      { productId: BUILDERS, plans: ['pro'], expiresAt: SOON },
    ]);
  });

  it('junta os níveis sem repetir e separa os produtos', () => {
    const grants = [
      grant({ productId: BUILDERS, plan: 'pro' }),
      grant({ productId: BUILDERS, plan: 'elite' }),
      grant({ productId: BUILDERS, plan: 'pro' }),
      grant({ productId: DEVQUEST }),
    ];
    expect(resolveProductAccess(active, grants, NOW)).toEqual([
      { productId: BUILDERS, plans: ['pro', 'elite'], expiresAt: null },
      { productId: DEVQUEST, plans: [], expiresAt: null },
    ]);
  });
});
