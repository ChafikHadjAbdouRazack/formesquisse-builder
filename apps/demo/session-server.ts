import type { ServerResponse } from 'node:http';
import type { PreviewServer, ViteDevServer } from 'vite';
import { parseSurveyDocument } from '../../packages/builder/src/survey-document.ts';

function createRoom(id: string) {
  const document = {
    title: 'Demande de devis ' + id,
    pages: [{ name: 'contact', elements: [
      { type: 'text', name: 'nom', title: 'Nom complet' },
      { type: 'text', name: 'courriel', title: 'Adresse e-mail' },
    ] }],
  };
  return {
    snapshot: { revision: 0, document },
    accepted: new Map<string, string>(),
    streams: new Set<ServerResponse>(),
  };
}

// Development only. No database, accounts or participant responses.
export function installSessions(server: PreviewServer | ViteDevServer) {
  const rooms = new Map<string, ReturnType<typeof createRoom>>();
  server.middlewares.use(async (request, response, next) => {
    const match = /^\/api\/devis\/([AB])(\/events)?$/.exec(request.url ?? '');
    if (!match) return next();
    const [, id, events] = match;
    const { host, origin } = request.headers;
    if (!host?.startsWith('127.0.0.1:') || (origin && origin !== 'http://' + host)) {
      return response.writeHead(403).end();
    }

    const room = rooms.get(id) ?? createRoom(id);
    rooms.set(id, room);
    response.setHeader('Cache-Control', 'no-store');
    if (events && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'text/event-stream' });
      room.streams.add(response);
      response.on('close', () => room.streams.delete(response));
      response.write('data: ' + room.snapshot.revision + '\n\n');
      return;
    }

    response.setHeader('Content-Type', 'application/json');
    if (request.method === 'GET') return response.end(JSON.stringify(room.snapshot));
    if (events || request.method !== 'POST' || request.headers['content-type'] !== 'application/json') {
      return response.writeHead(405).end();
    }
    try {
      let body = '';
      request.setEncoding('utf8');
      for await (const chunk of request) {
        body += chunk;
        if (body.length > 1_000_000) return response.writeHead(413).end();
      }
      const { id, baseRevision, document } = JSON.parse(body);
      if (typeof id !== 'string' || !id || !Number.isSafeInteger(baseRevision) || baseRevision < 0) {
        return response.writeHead(400).end();
      }
      const content = JSON.stringify({ baseRevision, document });
      if (room.accepted.has(id)) {
        if (room.accepted.get(id) !== content) return response.writeHead(409).end();
        return response.end('true');
      }
      if (baseRevision !== room.snapshot.revision) return response.end('false');
      parseSurveyDocument(JSON.stringify(document));
      const revision = baseRevision + 1;
      room.snapshot = { revision, document };
      room.accepted.set(id, content);
      // Exercise duplicate delivery (including the author's own notification).
      for (const stream of room.streams) stream.write(('data: ' + revision + '\n\n').repeat(2));
      response.end('true');
    } catch {
      response.writeHead(400).end();
    }
  });
}
