import type { BuildersClubService } from '../../integrations/builders-club/builders-club.service';
import type { PrismaService } from '../../prisma/prisma.service';

import { BuildersAccessService } from './builders-access.service';

const EMAIL = 'aluno@example.com';
const PRO = { isMember: true, plan: 'pro', name: 'Aluno' };
const NOT_MEMBER = { isMember: false, plan: null, name: null };

function setup(answer: object | null, grants: object[] = [], isEnabled = true) {
  const getMembership = jest.fn().mockResolvedValue(answer);
  const memberUpsert = jest.fn().mockResolvedValue({ id: 7, accessGrants: grants });
  const grantUpsert = jest.fn();
  const prisma = {
    product: { findUnique: jest.fn().mockResolvedValue({ id: 1 }) },
    member: { upsert: memberUpsert },
    accessGrant: { findMany: jest.fn().mockResolvedValue(grants), upsert: grantUpsert },
  } as unknown as PrismaService;
  const builders = { isEnabled, getMembership } as unknown as BuildersClubService;
  const service = new BuildersAccessService(prisma, builders);
  return { service, getMembership, memberUpsert, grantUpsert };
}

describe('BuildersAccessService', () => {
  it('cadastra o membro que só existe no Builders e grava o nível', async () => {
    const { service, memberUpsert, grantUpsert } = setup(PRO);
    expect(await service.refresh(EMAIL)).toBe(true);
    expect(memberUpsert.mock.calls[0][0]).toMatchObject({
      create: { email: EMAIL, name: 'Aluno' },
      // Quem já é aluno mantém o nome e a situação que tem.
      update: {},
    });
    expect(grantUpsert.mock.calls[0][0].create).toMatchObject({
      memberId: 7,
      source: 'BUILDERS_CLUB',
      plan: 'pro',
      status: 'ACTIVE',
    });
  });

  it('o plano gratuito também libera: quem limita é o Builders', async () => {
    const { service, grantUpsert } = setup({ ...PRO, plan: 'free' });
    await service.refresh(EMAIL);
    expect(grantUpsert.mock.calls[0][0].create).toMatchObject({ plan: 'free', status: 'ACTIVE' });
  });

  it('só grava quando algo mudou', async () => {
    const same = setup(PRO, [{ source: 'BUILDERS_CLUB', status: 'ACTIVE', plan: 'pro' }]);
    await same.service.refresh(EMAIL);
    expect(same.grantUpsert).not.toHaveBeenCalled();

    const upgraded = setup(PRO, [{ source: 'BUILDERS_CLUB', status: 'ACTIVE', plan: 'elite' }]);
    await upgraded.service.refresh(EMAIL);
    expect(upgraded.grantUpsert).toHaveBeenCalledTimes(1);
  });

  it('encerra o acesso de quem deixou de ser membro, mesmo vindo só de uma compra', async () => {
    const { service, grantUpsert } = setup(NOT_MEMBER, [
      { source: 'HUBLA', status: 'ACTIVE', memberId: 7, productId: 1 },
    ]);
    await service.refresh(EMAIL);
    expect(grantUpsert.mock.calls[0][0].create).toMatchObject({
      memberId: 7,
      productId: 1,
      source: 'BUILDERS_CLUB',
      status: 'REVOKED',
    });
  });

  it('não cria nada para quem não é membro nem tem acesso', async () => {
    const { service, memberUpsert, grantUpsert } = setup(NOT_MEMBER);
    expect(await service.refresh(EMAIL)).toBe(true);
    expect(memberUpsert).not.toHaveBeenCalled();
    expect(grantUpsert).not.toHaveBeenCalled();
  });

  it('sem resposta, não mexe em nada e pergunta de novo na próxima', async () => {
    const { service, getMembership, grantUpsert } = setup(null);
    expect(await service.refresh(EMAIL)).toBe(false);
    expect(await service.refresh(EMAIL)).toBe(false);
    expect(getMembership).toHaveBeenCalledTimes(2);
    expect(grantUpsert).not.toHaveBeenCalled();
  });

  it('não repete a consulta do mesmo aluno em seguida', async () => {
    const { service, getMembership } = setup(PRO);
    await service.refresh(EMAIL);
    await service.refresh(EMAIL);
    expect(getMembership).toHaveBeenCalledTimes(1);
  });

  it('sem a chave configurada, segue sem perguntar', async () => {
    const { service, getMembership } = setup(PRO, [], false);
    expect(await service.refresh(EMAIL)).toBe(true);
    expect(getMembership).not.toHaveBeenCalled();
  });
});
