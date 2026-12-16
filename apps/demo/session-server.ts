import type { ServerResponse } from 'node:http';
import type { PreviewServer, ViteDevServer } from 'vite';
import { checkStructure, createFormesquisseStructure } from '../../packages/builder/src/collaboration-structure.ts';

const lifetime = 8000;
interface Client {
  stream: ServerResponse;
  tab: number;
  author: string;
  expires: number;
  location: { page: string; path: string[] } | null;
  sequence: number;
}

function createRoom(id: string) {
  const document = {
    title: 'Demande de devis ' + id,
    pages: [{ name: 'contact', elements: [
      { type: 'text', name: 'nom', title: 'Nom complet' },
      ...(id === 'C' ? [{ type: 'panel', name: 'projet', title: 'Projet', elements: [] }] : []),
      { type: 'text', name: 'courriel', title: 'Adresse e-mail' },
    ] }],
  };
  return {
    sessionId: crypto.randomUUID(),
    snapshot: { revision: 0, document, structure: createFormesquisseStructure(document) },
    saved: new Map<number, typeof document>(),
    accepted: new Map<string, string>(),
    clients: new Map<string, Client>(),
    nextTab: 1,
    locked: false,
  };
}

type Room = ReturnType<typeof createRoom>;

function broadcast(room: Room) {
  const people = [...room.clients.values()].map(({ tab, author, location }) => ({
    tab, author, location, readOnly: author === 'benoit' && room.locked,
  }));
  const event = 'event: presence\ndata: ' + JSON.stringify(people) + '\n\n';
  for (const { stream } of room.clients.values()) stream.write(event);
}

// Development only. No database, accounts or participant responses.
export function installSessions(server: PreviewServer | ViteDevServer) {
  const rooms = new Map<string, ReturnType<typeof createRoom>>();
  server.middlewares.use(async (request, response, next) => {
    const match = /^\/api\/devis\/([ABC])(?:\/events\/(aicha|benoit)|\/saved\/(\d+))?$/.exec(request.url ?? '');
    if (!match) return next();
    const [, id, author, saved] = match;
    const { host, origin } = request.headers;
    if (!host?.startsWith('127.0.0.1:') || (origin && origin !== 'http://' + host)) {
      return response.writeHead(403).end();
    }

    const room = rooms.get(id) ?? createRoom(id);
    rooms.set(id, room);
    response.setHeader('Cache-Control', 'no-store');
    if (author && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'text/event-stream' });
      const key = crypto.randomUUID();
      const tab = room.nextTab++;
      const client: Client = { stream: response, tab, author, expires: Date.now() + lifetime, location: null, sequence: -1 };
      room.clients.set(key, client);
      function leave() {
        clearInterval(timer);
        if (room.clients.delete(key)) broadcast(room);
      }
      const timer = setInterval(() => {
        if (Date.now() >= client.expires) {
          leave();
          response.end();
        }
      }, 500);
      response.on('close', leave);
      response.write('event: ready\ndata: ' + JSON.stringify({ key, tab }) + '\n\n');
      broadcast(room);
      response.write('data: ' + room.snapshot.revision + '\n\n');
      return;
    }

    response.setHeader('Content-Type', 'application/json');
    if (saved && request.method === 'GET') {
      const document = room.saved.get(Number(saved));
      if (!document) return response.writeHead(404).end();
      return response.end(JSON.stringify({ id, sessionId: room.sessionId, revision: Number(saved), document }));
    }
    if (saved && request.method !== 'POST') return response.writeHead(405).end();
    if (request.method === 'GET') {
      const user = request.headers['x-demo-author'];
      const canResume = user === 'aicha' || (user === 'benoit' && !room.locked);
      return response.end(JSON.stringify({ ...room.snapshot, sessionId: room.sessionId, canResume }));
    }
    if (author || !['PUT', 'PATCH', 'POST'].includes(request.method ?? '') || request.headers['content-type'] !== 'application/json') {
      return response.writeHead(405).end();
    }
    try {
      let body = '';
      request.setEncoding('utf8');
      for await (const chunk of request) {
        body += chunk;
        if (body.length > 1_000_000) return response.writeHead(413).end();
      }
      // Resolve identity and permissions after receiving the entire request, even for retries.
      const key = request.headers['x-demo-session'];
      const client = typeof key === 'string' && room.clients.get(key);
      if (!client || client.expires <= Date.now()) return response.writeHead(401).end();
      const payload = JSON.parse(body);
      if (request.method === 'PUT') {
        const { location, sequence } = payload;
        if (!Number.isSafeInteger(sequence) || (location !== null && (!Array.isArray(location.path)
          || ![location.page, ...location.path].every(name => typeof name === 'string' && name)))) {
          return response.writeHead(400).end();
        }
        if (sequence > client.sequence) {
          client.sequence = sequence;
          client.expires = Date.now() + lifetime;
          const next = location && { page: location.page, path: location.path };
          const changed = JSON.stringify(client.location) !== JSON.stringify(next);
          client.location = next;
          if (changed) broadcast(room);
        }
        return response.end('true');
      }
      if (request.method === 'PATCH') {
        if (client.author !== 'aicha') return response.writeHead(403).end();
        if (typeof payload.locked !== 'boolean') return response.writeHead(400).end();
        room.locked = payload.locked;
        broadcast(room);
        return response.end('true');
      }
      if (request.headers['x-demo-room'] !== room.sessionId) return response.writeHead(403).end();
      if (client.author === 'benoit' && room.locked) return response.writeHead(403).end();
      if (saved) {
        const { revision, document } = room.snapshot;
        if (revision !== Number(saved)) return response.writeHead(409).end();
        room.saved.set(revision, document);
        return response.end(JSON.stringify({ id, sessionId: room.sessionId, revision }));
      }
      const { id: operationId, baseRevision, document, structure } = payload;
      if (typeof operationId !== 'string' || !operationId || !Number.isSafeInteger(baseRevision) || baseRevision < 0) {
        return response.writeHead(400).end();
      }
      const content = JSON.stringify({ baseRevision, document, structure });
      if (room.accepted.has(operationId)) {
        if (room.accepted.get(operationId) !== content) return response.writeHead(409).end();
        return response.end('true');
      }
      if (baseRevision !== room.snapshot.revision) return response.end('false');
      checkStructure(document, structure);
      const revision = baseRevision + 1;
      room.snapshot = { revision, document, structure };
      room.accepted.set(operationId, content);
      // Exercise duplicate delivery (including the author's own notification).
      for (const { stream } of room.clients.values()) stream.write(('data: ' + revision + '\n\n').repeat(2));
      response.end('true');
    } catch {
      response.writeHead(400).end();
    }
  });
}
