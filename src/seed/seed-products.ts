import './dry-run-flag';
import 'reflect-metadata';

import { runCommand } from './run-command';
import { SeedAccessModule } from './seed-access.module';
import { SeedProductsService } from './seed-products.service';

runCommand('SeedProducts', SeedAccessModule, SeedProductsService, (service) => service.run());
