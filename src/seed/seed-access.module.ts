import { Module } from '@nestjs/common';

import { ConfigAppModule } from '../config/config.module';
import { CurseducaModule } from '../integrations/curseduca/curseduca.module';
import { PrismaModule } from '../prisma/prisma.module';

import { AuditAccessService } from './audit-access.service';
import { CurseducaAccessLoader } from './curseduca-access.loader';
import { SeedMembersService } from './seed-members.service';
import { SeedProductsService } from './seed-products.service';

@Module({
  imports: [ConfigAppModule, PrismaModule, CurseducaModule],
  providers: [CurseducaAccessLoader, SeedProductsService, SeedMembersService, AuditAccessService],
})
export class SeedAccessModule {}
