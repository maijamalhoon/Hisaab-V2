import type { Plugin } from 'vite';
import auth from '../api/auth.js';
import config from '../api/config.js';
import data from '../api/data.js';
import records from '../api/records.js';
import account from '../api/account.js';

/** Run the actual Vercel handlers locally; this is not a mock API. */
export function localApi(): Plugin {
  return {
    name: 'hisaab-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const handlers = {
          '/api/auth': auth,
          '/api/config': config,
          '/api/data': data,
          '/api/records': records,
          '/api/account': account,
        };
        const handler = handlers[(req.url || '').split('?')[0] as keyof typeof handlers];
        if (!handler) return next();
        let body = '',
          size = 0;
        try {
          for await (const part of req) {
            size += Buffer.byteLength(part);
            if (size > 1_100_000) {
              res.writeHead(413, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'This request is too large.' }));
              return;
            }
            body += part.toString();
          }
          const request = Object.assign(req, { body });
          const response = Object.assign(res, {
            status(code: number) {
              res.statusCode = code;
              return response;
            },
            json(value: unknown) {
              res.end(JSON.stringify(value));
              return response;
            },
          });
          await handler(request, response);
        } catch (error) {
          server.config.logger.error(error instanceof Error ? error.message : 'Local API failed');
          if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'The local API could not complete this request.' }));
        }
      });
    },
  };
}
