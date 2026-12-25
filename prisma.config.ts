import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Sem `env()` de propósito: `prisma generate` roda no postinstall e não
    // precisa de banco. Os comandos de migrate falham sozinhos se faltar a URL.
    url: process.env.DOBRO_API_DATABASE_URL ?? '',
  },
});
