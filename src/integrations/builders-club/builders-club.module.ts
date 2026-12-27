import { Module } from '@nestjs/common';

import { ConfigAppModule } from '../../config/config.module';

import { BuildersClubService } from './builders-club.service';

@Module({
  imports: [ConfigAppModule],
  providers: [BuildersClubService],
  exports: [BuildersClubService],
})
export class BuildersClubModule {}
