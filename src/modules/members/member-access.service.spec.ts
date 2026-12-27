import type { PrismaService } from '../../prisma/prisma.service';

import type { BuildersAccessService } from './builders-access.service';
import { MemberAccessService } from './member-access.service';

const PAST = new Date('2020-01-01');
const FUTURE = new Date('2099-01-01');

const grant = (externalId: string, expiresAt: Date | null) => ({
  productId: 2,
  source: 'CURSEDUCA',
  externalId,
  plan: null,
  status: 'ACTIVE',
  startsAt: PAST,
  expiresAt,
});

function setup(member: object | null, buildersAnswered = true) {
  const product = (id: number, slug: string) => ({
    id,
    slug,
    name: slug,
    salesUrl: null,
    platformUrl: null,
    externalRefs: [{ source: 'CURSEDUCA', externalId: '17', label: 'Turma 5 anos' }],
    courses: [{ section: 'Projetos', course: { id: 10, slug: 'curso', title: 'Curso' } }],
  });
  const findMany = jest
    .fn()
    .mockResolvedValue([product(1, 'builders-club'), product(2, 'devquest')]);
  const findUnique = jest.fn().mockResolvedValue(member);
  const prisma = { member: { findUnique }, product: { findMany } } as unknown as PrismaService;
  const refresh = jest.fn().mockResolvedValue(buildersAnswered);
  const builders = { refresh } as unknown as BuildersAccessService;
  return { service: new MemberAccessService(prisma, builders), findMany, findUnique };
}

describe('MemberAccessService', () => {
  const member = { id: 1, email: 'aluno@example.com', name: 'Aluno', status: 'ACTIVE' };

  it('mostra a turma e a expiração do que vale, e bloqueia o resto', async () => {
    const accessGrants = [grant('2', PAST), grant('17', FUTURE)];
    const { service, findMany, findUnique } = setup({ ...member, accessGrants });

    const { products } = await service.getByEmail(' Aluno@Example.com ');

    expect(findUnique.mock.calls[0][0].where).toEqual({ email: 'aluno@example.com' });
    // Produto fora da vitrine só é buscado se o aluno tiver acesso a ele.
    expect(findMany.mock.calls[0][0].where).toEqual({
      OR: [{ isListed: true }, { id: { in: [2] } }],
    });
    expect(findMany.mock.calls[0][0].include.courses.orderBy).toEqual({ order: 'asc' });
    expect(products[0]).toMatchObject({ hasAccess: false, expiresAt: null, grants: [] });
    expect(products[1]).toMatchObject({
      hasAccess: true,
      expiresAt: FUTURE,
      courses: [{ id: 10, slug: 'curso', title: 'Curso', section: 'Projetos' }],
      grants: [{ externalId: '17', name: 'Turma 5 anos', expiresAt: FUTURE }],
    });
  });

  it('não libera nada para aluno inativo', async () => {
    const accessGrants = [grant('17', null)];
    const { service } = setup({ ...member, status: 'INACTIVE', accessGrants });
    const { products } = await service.getByEmail(member.email);
    expect(products.map((p) => [p.hasAccess, p.grants.length])).toEqual([
      [false, 0],
      [false, 0],
    ]);
  });

  it('a resposta do Builders vale mais que a compra registrada aqui', async () => {
    const purchase = { ...grant('compra', null), productId: 1, source: 'HUBLA', plan: 'pro' };
    const answer = { ...purchase, externalId: 'membership', source: 'BUILDERS_CLUB' };
    const builders = async (accessGrants: object[]) =>
      (await setup({ ...member, accessGrants }).service.getByEmail(member.email)).products[0];

    expect(await builders([purchase])).toMatchObject({ hasAccess: true, plans: ['pro'] });
    expect(await builders([purchase, { ...answer, status: 'REVOKED' }])).toMatchObject({
      hasAccess: false,
      grants: [],
    });
    const elite = await builders([purchase, { ...answer, plan: 'elite' }]);
    expect(elite).toMatchObject({ hasAccess: true, plans: ['elite'] });
  });

  it('com o Builders fora do ar, vale o que está gravado', async () => {
    const accessGrants = [{ ...grant('membership', null), productId: 1, source: 'BUILDERS_CLUB' }];
    const { service } = setup({ ...member, accessGrants }, false);
    expect((await service.getByEmail(member.email)).products[0].hasAccess).toBe(true);
  });

  it('sem cadastro e sem resposta do Builders, não afirma que o aluno não existe', async () => {
    const promise = setup(null, false).service.getByEmail('x@example.com');
    await expect(promise).rejects.toMatchObject({ status: 503 });
  });

  it('responde 404 quando o aluno não existe', async () => {
    await expect(setup(null).service.getByEmail('x@example.com')).rejects.toThrow('não encontrado');
  });
});
