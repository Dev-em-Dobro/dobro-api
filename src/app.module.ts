import { Module } from '@nestjs/common';

import { AuthModule } from './auth/auth.module';
import { ConfigAppModule } from './config/config.module';
import { CurseducaModule } from './integrations/curseduca/curseduca.module';
import { CoursesModule } from './modules/courses/courses.module';
import { HealthModule } from './modules/health/health.module';
import { LessonsModule } from './modules/lessons/lessons.module';
import { MembersModule } from './modules/members/members.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigAppModule,
    PrismaModule,
    CurseducaModule,
    AuthModule,
    HealthModule,
    CoursesModule,
    LessonsModule,
    MembersModule,
    WebhooksModule,
  ],
})
export class AppModule {}
