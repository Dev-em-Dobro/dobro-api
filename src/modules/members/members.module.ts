import { Module } from '@nestjs/common';

import { MemberAccessService } from './member-access.service';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';

@Module({
  controllers: [MembersController],
  providers: [MembersService, MemberAccessService],
})
export class MembersModule {}
