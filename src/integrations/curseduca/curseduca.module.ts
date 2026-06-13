import { Module } from '@nestjs/common';

import { CurseducaService } from './curseduca.service';

@Module({
  providers: [CurseducaService],
  exports: [CurseducaService],
})
export class CurseducaModule {}
