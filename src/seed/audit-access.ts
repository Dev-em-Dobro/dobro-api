import 'reflect-metadata';

import { AuditAccessService } from './audit-access.service';
import { runCommand } from './run-command';
import { SeedAccessModule } from './seed-access.module';

runCommand('AuditAccess', SeedAccessModule, AuditAccessService, (service) => service.run());
