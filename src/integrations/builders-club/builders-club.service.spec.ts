import { createServer, Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { EnvService } from '../../config/env.service';

import { BuildersClubService } from './builders-club.service';

describe('BuildersClubService', () => {
  let server: Server;
  let reply: { status: number; body: unknown };
  let requests: { url?: string; key?: string | string[] }[];
  let service: BuildersClubService;

  beforeEach(async () => {
    requests = [];
    server = createServer((req, res) => {
      requests.push({ url: req.url, key: req.headers['x-api-key'] });
      res.writeHead(reply.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(reply.body));
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    service = new BuildersClubService({
      buildersClubApiUrl: `http://127.0.0.1:${port}`,
      buildersClubApiKey: 'chave',
    } as EnvService);
    jest.spyOn(service['logger'], 'error').mockImplementation();
  });

  afterEach(() => new Promise((done) => server.close(done)));

  it('envia a chave e não põe o e-mail no endereço', async () => {
    reply = { status: 200, body: { ok: true, membro: true, plano: 'elite', nome: 'Ana' } };
    expect(await service.getMembership('a@example.com')).toEqual({
      isMember: true,
      plan: 'elite',
      name: 'Ana',
    });
    expect(requests).toEqual([{ url: '/api/integracoes/dobro-api/membro', key: 'chave' }]);
  });

  it.each([
    ['erro do servidor', { status: 500, body: {} }],
    ['chave recusada', { status: 401, body: {} }],
    ['resposta fora do contrato', { status: 200, body: { membro: 'sim' } }],
  ])('%s fica sem resposta e pausa as próximas consultas', async (_, bad) => {
    reply = bad;
    expect(await service.getMembership('a@example.com')).toBeNull();
    expect(await service.getMembership('b@example.com')).toBeNull();
    expect(requests).toHaveLength(1);
  });

  it('e-mail inválido não é membro e não pausa as consultas dos outros', async () => {
    reply = { status: 400, body: {} };
    expect(await service.getMembership('x')).toMatchObject({ isMember: false });
    reply = { status: 200, body: { membro: false, plano: null, nome: null } };
    await service.getMembership('a@example.com');
    expect(requests).toHaveLength(2);
  });
});
