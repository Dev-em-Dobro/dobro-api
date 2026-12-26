// Importe este arquivo ANTES de qualquer outro no entrypoint: o ConfigModule lê
// as variáveis de ambiente assim que é importado.
//
// A flag existe porque `DRY_RUN=true comando` não funciona no Windows.
if (process.argv.includes('--dry-run')) {
  process.env.DRY_RUN = 'true';
}
