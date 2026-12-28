import { Module } from '@nestjs/common';

import { BuildersClubModule } from '../../integrations/builders-club/builders-club.module';

import { BuildersAccessService } from './builders-access.service';
import { MemberAccessService } from './member-access.service';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';

@Module({
  imports: [BuildersClubModule],
  controllers: [MembersController],
  providers: [MembersService, MemberAccessService, BuildersAccessService],
})
export class MembersModule {}
