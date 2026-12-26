import 'reflect-metadata';

import { runCommand } from '../run-command';

import { ImportHistoryModule } from './import-history.module';
import { ImportHistoryService } from './import-history.service';

const args = process.argv.slice(2);
const folder = args.find((arg) => !arg.startsWith('--'));
if (!folder) {
  console.error('Uso: pnpm import:history <pasta com os arquivos> [--apply]');
  process.exit(1);
}

runCommand('ImportHistory', ImportHistoryModule, ImportHistoryService, (service) =>
  service.run(folder, args.includes('--apply')),
);
