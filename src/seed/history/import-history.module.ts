import { Module } from '@nestjs/common';

import { ConfigAppModule } from '../../config/config.module';
import { PrismaModule } from '../../prisma/prisma.module';

import { ImportHistoryService } from './import-history.service';

@Module({ imports: [ConfigAppModule, PrismaModule], providers: [ImportHistoryService] })
export class ImportHistoryModule {}
