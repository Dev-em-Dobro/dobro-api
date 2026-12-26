export type Row = Record<string, string>;

/** Transforma a tabela em objetos e garante que as colunas usadas existem. */
export function toRows(table: unknown[][], columns: string[], file: string): Row[] {
  const [header = [], ...lines] = table;
  const names = header.map(toText);
  const missing = columns.filter((column) => !names.includes(column));
  if (missing.length > 0) throw new Error(`${file}: faltam as colunas ${missing.join(', ')}`);

  const indexes = columns.map((column) => [column, names.indexOf(column)] as const);
  return lines
    .filter((line) => line.some((cell) => toText(cell) !== ''))
    .map((line) =>
      Object.fromEntries(indexes.map(([column, index]) => [column, toText(line[index])])),
    );
}

/** CSV separado por `;`, com aspas opcionais. */
export function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const text = content.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"' && cell === '') quoted = true;
    else if (char === ';' || char === '\n') {
      row.push(cell.replace(/\r$/, ''));
      cell = '';
      if (char === '\n') {
        rows.push(row);
        row = [];
      }
    } else cell += char;
  }
  if (cell !== '' || row.length > 0) rows.push([...row, cell]);
  return rows;
}

/** Datas dos arquivos: `dd/mm/aaaa hh:mm:ss`, no horário de Brasília. */
export function parseDate(value: string): Date | undefined {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}:\d{2}:\d{2}))?$/.exec(value);
  if (!match) return undefined;
  const [, day, month, year, time = '00:00:00'] = match;
  const date = new Date(`${year}-${month}-${day}T${time}-03:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function toText(cell: unknown): string {
  return typeof cell === 'string' || typeof cell === 'number' ? String(cell).trim() : '';
}
