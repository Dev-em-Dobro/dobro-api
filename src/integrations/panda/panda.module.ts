import { Module } from '@nestjs/common';

import { ConfigAppModule } from '../../config/config.module';

import { PandaVideoService } from './panda.service';

@Module({
  imports: [ConfigAppModule],
  providers: [PandaVideoService],
  exports: [PandaVideoService],
})
export class PandaVideoModule {}
