import { Module } from '@nestjs/common';

import { ConfigAppModule } from './config/config.module';
import { CurseducaModule } from './integrations/curseduca/curseduca.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [ConfigAppModule, PrismaModule, CurseducaModule],
})
export class AppModule {}
