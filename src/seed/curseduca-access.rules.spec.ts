import type { CurseducaGroupMember } from '../integrations/curseduca/curseduca.types';

import { consolidateMembers, preferGrant, toGrant, toMemberStatus } from './curseduca-access.rules';

const NOW = new Date('2026-12-25T12:00:00Z');
const RELATIVE = { expirationType: 'RELATIVE' };
const LIFETIME = { expirationType: 'LIFETIME' };

function link(overrides: Partial<CurseducaGroupMember> = {}): CurseducaGroupMember {
  return {
    id: 1,
    uuid: 'u1',
    name: 'Aluno',
    email: 'aluno@example.com',
    enteredAt: '2026-01-01T00:00:00Z',
    expiresAt: null,
    accessExpiresAt: '2027-01-01T00:00:00Z',
    isActive: true,
    inactivatedAt: null,
    hasAccess: true,
    ...overrides,
  };
}

describe('toGrant', () => {
  it('usa o vencimento efetivo mesmo quando a data do vínculo vem vazia', () => {
    expect(toGrant(RELATIVE, link(), NOW)).toMatchObject({
      status: 'ACTIVE',
      startsAt: new Date('2026-01-01T00:00:00Z'),
      expiresAt: new Date('2027-01-01T00:00:00Z'),
    });
  });

  it('ignora a data em turma vitalícia, como a Curseduca faz', () => {
    const past = '2026-06-12T00:00:00Z';
    const grant = toGrant(LIFETIME, link({ expiresAt: past, accessExpiresAt: past }), NOW);
    expect(grant).toMatchObject({ status: 'ACTIVE', expiresAt: null });
  });

  it('encerra o acesso de quem foi removido da turma, inclusive vitalícia', () => {
    const removed = link({
      isActive: false,
      hasAccess: false,
      inactivatedAt: '2026-03-01T00:00:00Z',
    });
    expect(toGrant(LIFETIME, removed, NOW)).toMatchObject({
      status: 'REVOKED',
      statusReason: 'curseduca:removido-da-turma',
      statusChangedAt: new Date('2026-03-01T00:00:00Z'),
    });
  });

  it('mantém ACTIVE o acesso vencido: quem bloqueia é a data', () => {
    const past = '2026-06-12T00:00:00Z';
    const grant = toGrant(RELATIVE, link({ accessExpiresAt: past, hasAccess: false }), NOW);
    expect(grant).toMatchObject({ status: 'ACTIVE', expiresAt: new Date(past) });
  });

  it('não libera quando a Curseduca nega o acesso sem explicar pela data', () => {
    expect(toGrant(RELATIVE, link({ hasAccess: false }), NOW)).toMatchObject({
      status: 'REVOKED',
      statusReason: 'curseduca:sem-acesso',
    });
  });
});

describe('preferGrant', () => {
  const grant = (status: 'ACTIVE' | 'REVOKED', expiresAt: string | null) => ({
    status,
    statusReason: null,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
  });

  it.each([
    ['ativo vence encerrado', grant('REVOKED', null), grant('ACTIVE', '2027-01-01')],
    ['data maior vence', grant('ACTIVE', '2027-01-01'), grant('ACTIVE', '2028-01-01')],
    ['sem vencimento vence data', grant('ACTIVE', '2027-01-01'), grant('ACTIVE', null)],
  ])('%s, em qualquer ordem', (_, worse, better) => {
    expect(preferGrant(worse, better)).toBe(better);
    expect(preferGrant(better, worse)).toBe(better);
  });
});

describe('consolidateMembers', () => {
  const member = (id: number, email: string, situation?: string) => ({
    id,
    name: `Aluno ${id}`,
    email,
    situation,
  });

  it('importa inativos e bloqueados como INACTIVE', () => {
    expect(toMemberStatus('INACTIVE')).toBe('INACTIVE');
    expect(toMemberStatus('BLOCKED')).toBe('INACTIVE');
    expect(toMemberStatus('ACTIVE')).toBe('ACTIVE');
    expect(toMemberStatus(undefined)).toBe('ACTIVE');
  });

  it('fica com a conta ativa quando o e-mail se repete, em qualquer ordem', () => {
    const old = member(1, 'Aluno@Example.com ', 'INACTIVE');
    const current = member(2, 'aluno@example.com', 'ACTIVE');
    for (const list of [
      [old, current],
      [current, old],
    ]) {
      const { members } = consolidateMembers(list);
      expect(members).toHaveLength(1);
      expect(members[0]).toMatchObject({
        email: 'aluno@example.com',
        curseducaId: 2,
        status: 'ACTIVE',
      });
    }
  });

  it('conta quem não tem e-mail', () => {
    expect(consolidateMembers([member(1, '', 'ACTIVE')])).toEqual({ members: [], skipped: 1 });
  });

  it('usa o e-mail como nome quando o nome vem em branco', () => {
    const { members } = consolidateMembers([{ ...member(1, 'a@example.com'), name: ' ' }]);
    expect(members[0].name).toBe('a@example.com');
  });
});
