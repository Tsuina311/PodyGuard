import Fastify from 'fastify';
import type { Plugin } from 'vite';
import { scryfallRoutes } from '../../server/src/routes/scryfall';
import type { ScryfallClient } from '../../server/src/scryfall/scryfall-client';

/** Local card lookups do not need a running API or database. Never used in builds/preview. */
export function devScryfall(client?: ScryfallClient): Plugin {
  return {
    name: 'podyguard-dev-scryfall',
    apply: 'serve',
    configureServer(server) {
      const app = Fastify({ logger: false });
      const ready = app.register(scryfallRoutes, { client }).ready();
      server.httpServer?.once('close', () => { void app.close(); });
      server.middlewares.use('/api/scryfall', (request, response, next) => {
        if (request.method !== 'GET') { next(); return; }
        void ready.then(async () => {
          const result = await app.inject({ method: 'GET', url: `/scryfall${request.url ?? '/'}` });
          response.statusCode = result.statusCode;
          response.setHeader('Content-Type', 'application/json; charset=utf-8');
          const retryAfter = result.headers['retry-after'];
          if (retryAfter !== undefined) response.setHeader('Retry-After', retryAfter);
          response.end(result.body);
        }).catch(next);
      });
    },
  };
}
