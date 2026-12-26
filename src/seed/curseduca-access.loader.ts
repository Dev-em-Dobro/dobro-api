import { Injectable, Logger } from '@nestjs/common';

import { CurseducaService } from '../integrations/curseduca/curseduca.service';
import type {
  CurseducaGroup,
  CurseducaGroupDetails,
  CurseducaGroupMember,
  CurseducaMember,
} from '../integrations/curseduca/curseduca.types';

export interface CurseducaAccessSnapshot {
  members: CurseducaMember[];
  groups: { group: CurseducaGroupDetails; links: CurseducaGroupMember[] }[];
  // Turmas que não puderam ser lidas por completo. Não tire conclusões sobre elas.
  failedGroups: CurseducaGroup[];
}

/** Lê alunos e turmas da Curseduca. Usado pela importação e pelo relatório. */
@Injectable()
export class CurseducaAccessLoader {
  private readonly logger = new Logger(CurseducaAccessLoader.name);

  constructor(private readonly curseduca: CurseducaService) {}

  async load(): Promise<CurseducaAccessSnapshot> {
    const members = await this.curseduca.listAllMembers();
    const allGroups = await this.curseduca.listAllGroups();
    const groups: CurseducaAccessSnapshot['groups'] = [];
    const failedGroups: CurseducaGroup[] = [];

    // Uma turma por vez: a Curseduca não documenta limite de requisições.
    for (const group of allGroups) {
      try {
        const [details, links] = await Promise.all([
          this.curseduca.getGroup(group.uuid),
          this.curseduca.listMembersOfGroup(group.id),
        ]);
        groups.push({ group: { ...group, expirationType: details.expirationType }, links });
      } catch (error) {
        failedGroups.push(group);
        this.logger.error(
          `Turma ${group.id} (${group.name}) não foi lida: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    return { members, groups, failedGroups };
  }
}
