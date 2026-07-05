import { Module } from '@nestjs/common';

import { ConfigAppModule } from '../config/config.module';
import { CurseducaModule } from '../integrations/curseduca/curseduca.module';
import { PandaVideoModule } from '../integrations/panda/panda.module';
import { PrismaModule } from '../prisma/prisma.module';

import { SeedSubtitlesService } from './seed-subtitles.service';

@Module({
  imports: [ConfigAppModule, PrismaModule, CurseducaModule, PandaVideoModule],
  providers: [SeedSubtitlesService],
  exports: [SeedSubtitlesService],
})
export class SeedSubtitlesModule {}
