import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { environment } from './environments/environment';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

const GATEWAY = process.env['API_URL'] ?? 'http://localhost:80';

// D-09: no se revela la tecnología del servidor.
app.disable('x-powered-by');

// D-03 y D-09: cabeceras de seguridad en todas las respuestas.
const externos = [environment.apiGateway, environment.cognito.domain]
  .filter((origen) => origen.startsWith('https://'))
  .join(' ');
const POLITICA_DE_CONTENIDO = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  `img-src 'self' data: blob: ${externos}`,
  "font-src 'self'",
  `connect-src 'self' ${externos}`,
  "frame-src 'none'",
  "media-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  `form-action 'self' ${environment.cognito.domain}`,
  "frame-ancestors 'none'",
].join('; ');

app.use((_req, res, next) => {
  res.set({
    'Content-Security-Policy': POLITICA_DE_CONTENIDO,
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
  });
  next();
});

// D-04: los endpoints de administración del backend no se publican por el frontend.
app.use('/actuator', (_req, res) => {
  res.status(404).type('text/plain').send('No encontrado');
});

app.use(
  createProxyMiddleware({
    target: GATEWAY,
    changeOrigin: true,
    pathFilter: ['/api/**', '/auth/**', '/fallback/**'],
  })
);

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);