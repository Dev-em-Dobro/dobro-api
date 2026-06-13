import { Module } from '@nestjs/common';

import { ConfigAppModule } from '../config/config.module';
import { CurseducaModule } from '../integrations/curseduca/curseduca.module';
import { PrismaModule } from '../prisma/prisma.module';

import { SeedService } from './seed.service';

@Module({
  imports: [ConfigAppModule, PrismaModule, CurseducaModule],
  providers: [SeedService],
  exports: [SeedService],
})
export class SeedModule {}
