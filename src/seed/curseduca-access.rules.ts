import type {
  CurseducaGroupDetails,
  CurseducaGroupMember,
  CurseducaMember,
} from '../integrations/curseduca/curseduca.types';
import type { AccessStatus, MemberStatus } from '../generated/prisma/enums';

export interface CurseducaGrant {
  status: AccessStatus;
  statusReason: string | null;
  statusChangedAt?: Date;
  startsAt?: Date;
  expiresAt: Date | null;
}

export interface CurseducaMemberData {
  email: string;
  name: string;
  status: MemberStatus;
  curseducaId?: number;
  uuid?: string;
  createdAtCurseduca?: Date;
}

const ACTIVE_SITUATIONS = new Set(['ACTIVE', 'ACTIVATED', 'ATIVO']);

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

export function toMemberStatus(situation: string | undefined): MemberStatus {
  // A Curseduca já omitiu o campo em alguns payloads. Nesse caso quem decide é o
  // vínculo com a turma, que também é conferido.
  if (!situation) return 'ACTIVE';
  return ACTIVE_SITUATIONS.has(situation.toUpperCase()) ? 'ACTIVE' : 'INACTIVE';
}

/**
 * Um registro por e-mail. Havendo contas repetidas, a ativa ganha: a inativa é
 * uma conta antiga e não pode bloquear a atual.
 */
export function consolidateMembers(members: CurseducaMember[]): {
  members: CurseducaMemberData[];
  skipped: number;
} {
  const byEmail = new Map<string, CurseducaMemberData>();
  let skipped = 0;

  for (const raw of members) {
    const email = normalizeEmail(raw.email);
    if (!email) {
      skipped += 1;
      continue;
    }
    // Sem nome o aluno ainda consegue entrar: não pode perder o acesso por isso.
    const name = (raw.name ?? '').trim() || email;

    const status = toMemberStatus(raw.situation);
    const current = byEmail.get(email);
    if (current && (current.status === 'ACTIVE' || status === 'INACTIVE')) continue;

    byEmail.set(email, {
      email,
      name,
      status,
      curseducaId: raw.id,
      uuid: raw.uuid,
      createdAtCurseduca: raw.createdAt ? new Date(raw.createdAt) : undefined,
    });
  }

  return { members: [...byEmail.values()], skipped };
}

/** Vencimento efetivo do vínculo. null = sem vencimento. */
export function effectiveExpiration(
  group: Pick<CurseducaGroupDetails, 'expirationType'>,
  link: CurseducaGroupMember,
): Date | null {
  // Alguns vínculos de turmas vitalícias têm data, mas a Curseduca a ignora:
  // o aluno continua entrando depois dela.
  if (group.expirationType === 'LIFETIME') return null;

  const raw = link.accessExpiresAt !== undefined ? link.accessExpiresAt : link.expiresAt;
  return raw ? new Date(raw) : null;
}

export function toGrant(
  group: Pick<CurseducaGroupDetails, 'expirationType'>,
  link: CurseducaGroupMember,
  now: Date,
  memberActive = true,
): CurseducaGrant {
  const expiresAt = effectiveExpiration(group, link);
  const base = {
    startsAt: link.enteredAt ? new Date(link.enteredAt) : undefined,
    expiresAt,
  };

  if (link.isActive === false) {
    return {
      ...base,
      status: 'REVOKED',
      statusReason: 'curseduca:removido-da-turma',
      statusChangedAt: link.inactivatedAt ? new Date(link.inactivatedAt) : undefined,
    };
  }

  if (!memberActive) {
    return { ...base, status: 'REVOKED', statusReason: 'curseduca:aluno-inativo' };
  }

  // A Curseduca diz que não há acesso, mas a data não explica o motivo. Na
  // dúvida, não liberamos.
  const expired = expiresAt !== null && expiresAt <= now;
  if (link.hasAccess === false && !expired) {
    return { ...base, status: 'REVOKED', statusReason: 'curseduca:sem-acesso' };
  }

  return { ...base, status: 'ACTIVE', statusReason: null };
}

/** Entre dois vínculos do mesmo aluno com a mesma turma, o que libera mais. */
export function preferGrant(a: CurseducaGrant, b: CurseducaGrant): CurseducaGrant {
  if (a.status !== b.status) return a.status === 'ACTIVE' ? a : b;
  if (a.expiresAt === null) return a;
  if (b.expiresAt === null) return b;
  return a.expiresAt >= b.expiresAt ? a : b;
}
