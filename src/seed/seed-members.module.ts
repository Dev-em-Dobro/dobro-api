import { Module } from '@nestjs/common';

import { ConfigAppModule } from '../config/config.module';
import { CurseducaModule } from '../integrations/curseduca/curseduca.module';
import { PrismaModule } from '../prisma/prisma.module';

import { SeedMembersService } from './seed-members.service';

@Module({
  imports: [ConfigAppModule, PrismaModule, CurseducaModule],
  providers: [SeedMembersService],
  exports: [SeedMembersService],
})
export class SeedMembersModule {}
