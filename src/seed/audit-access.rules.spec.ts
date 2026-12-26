import { compareAccess, ExpectedAccess, expectedAccess, toCsv } from './audit-access.rules';
import type { CurseducaAccessSnapshot } from './curseduca-access.loader';

const D1 = '2027-01-01T00:00:00.000Z';
const D2 = '2028-01-01T00:00:00.000Z';

function snapshot(): CurseducaAccessSnapshot {
  const link = (id: number, hasAccess: boolean, accessExpiresAt: string | null) => ({
    id,
    uuid: `u${id}`,
    name: `Aluno ${id}`,
    email: `A${id}@example.com`,
    hasAccess,
    accessExpiresAt,
  });
  return {
    members: [
      { id: 1, name: 'Aluno 1', email: 'a1@example.com', situation: 'ACTIVE' },
      { id: 2, name: 'Aluno 2', email: 'a2@example.com', situation: 'INACTIVE' },
      { id: 3, name: 'Aluno 3', email: 'a3@example.com', situation: 'ACTIVE' },
    ],
    groups: [
      {
        group: { id: 10, uuid: 'g10', name: 'Um ano', expirationType: 'RELATIVE' },
        links: [link(1, true, D1), link(2, true, D1), link(3, false, D1)],
      },
      {
        group: { id: 11, uuid: 'g11', name: 'Dois anos', expirationType: 'RELATIVE' },
        links: [link(1, true, D2)],
      },
    ],
    failedGroups: [],
  };
}

const productsByGroup = new Map([
  ['10', ['devquest', 'starter']],
  ['11', ['devquest']],
]);

describe('expectedAccess', () => {
  const expected = expectedAccess(snapshot(), productsByGroup);

  it('soma as turmas e fica com o maior vencimento por produto', () => {
    const products = expected.get('a1@example.com');
    expect(products?.get('devquest')).toEqual({ expiresAt: new Date(D2), groups: ['10', '11'] });
    expect(products?.get('starter')).toEqual({ expiresAt: new Date(D1), groups: ['10'] });
  });

  it('ignora aluno inativo e vínculo sem acesso', () => {
    expect([...expected.keys()]).toEqual(['a1@example.com']);
  });

  it('considera turma vitalícia sem vencimento', () => {
    const data = snapshot();
    data.groups[0].group.expirationType = 'LIFETIME';
    const products = expectedAccess(data, productsByGroup).get('a1@example.com');
    expect(products?.get('devquest')?.expiresAt).toBeNull();
  });
});

describe('compareAccess', () => {
  const expected = (expiresAt: Date | null) =>
    new Map([
      ['a@example.com', new Map<string, ExpectedAccess>([['p', { expiresAt, groups: ['1'] }]])],
    ]);
  const actual = (expiresAt: Date | null) =>
    new Map([['a@example.com', new Map([['p', { expiresAt }]])]]);

  it('não aponta nada quando os dois lados batem', () => {
    expect(compareAccess(expected(new Date(D1)), actual(new Date(D1)))).toEqual([]);
    expect(compareAccess(expected(null), actual(null))).toEqual([]);
  });

  it('separa falta de acesso, acesso a mais e data diferente', () => {
    const types = (rows: ReturnType<typeof compareAccess>) => rows.map((row) => row.type);
    expect(types(compareAccess(expected(null), new Map()))).toEqual(['FALTA_ACESSO']);
    expect(types(compareAccess(new Map(), actual(null)))).toEqual(['ACESSO_A_MAIS']);
    expect(types(compareAccess(expected(null), actual(new Date(D1))))).toEqual(['DATA_DIFERENTE']);
  });
});

describe('toCsv', () => {
  it('escapa aspas e neutraliza fórmulas', () => {
    const csv = toCsv([{ a: 'x;"y"', b: '=1+1' }], ['a', 'b']);
    expect(csv).toBe('\uFEFF"a";"b"\r\n"x;""y""";"\'=1+1"\r\n');
  });
});
