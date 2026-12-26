import './dry-run-flag';
import 'reflect-metadata';

import { runCommand } from './run-command';
import { SeedAccessModule } from './seed-access.module';
import { SeedMembersService } from './seed-members.service';

runCommand('SeedMembers', SeedAccessModule, SeedMembersService, (service) => service.run());
