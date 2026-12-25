import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

process.env.DOBRO_API_DATABASE_URL = 'postgresql://u:p@localhost:5432/unused';
process.env.DOBRO_API_KEYS = 'chave-teste, outra-chave';
process.env.CURSEDUCA_API_KEY = 'x';
process.env.CURSEDUCA_ACCESS_TOKEN = 'x';

import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';
import { PrismaService } from '../src/prisma/prisma.service';

const member = { id: 1, email: 'aluno@exemplo.com', name: 'Aluno' };
const prisma = {
  $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
  member: {
    count: jest.fn().mockResolvedValue(1),
    findMany: jest.fn().mockResolvedValue([member]),
    findUnique: jest.fn(({ where }) =>
      Promise.resolve(where.id === 1 || where.email === member.email ? member : null),
    ),
  },
};

describe('HTTP', () => {
  let app: INestApplication;
  const get = (path: string, key = 'chave-teste') =>
    request(app.getHttpServer()).get(`/api/v1${path}`).set('x-api-key', key);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(() => app.close());

  it('health é público', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200);
  });

  it('exige uma API key válida', async () => {
    await request(app.getHttpServer()).get('/api/v1/members').expect(401);
    await get('/members', 'errada').expect(401);
    await get('/members', 'outra-chave').expect(200);
  });

  it('converte a paginação da query string', async () => {
    const res = await get('/members?limit=5&offset=10').expect(200);
    expect(res.body.metadata).toMatchObject({ limit: 5, offset: 10, totalCount: 1 });
    expect(prisma.member.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 5, skip: 10 }),
    );
  });

  it('recusa parâmetro desconhecido', async () => {
    await get('/members?foo=1').expect(400);
  });

  it('busca aluno por e-mail sem diferenciar maiúsculas', async () => {
    const res = await get('/members/by-email/ALUNO@exemplo.com').expect(200);
    expect(res.body.email).toBe(member.email);
  });

  it('não expõe o detalhe de um erro interno', async () => {
    prisma.member.findUnique.mockRejectedValueOnce(new Error('segredo do banco'));
    const res = await get('/members/1').expect(500);
    expect(JSON.stringify(res.body)).not.toContain('segredo');
  });

  it('responde 404 e 400 no formato padrão', async () => {
    const res = await get('/members/999').expect(404);
    expect(res.body).toMatchObject({ statusCode: 404, path: '/api/v1/members/999' });
    await get('/members/abc').expect(400);
  });
});
