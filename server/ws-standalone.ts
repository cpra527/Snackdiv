import http from 'node:http';
import dotenv from 'dotenv';
import express from 'express';
import { createApiApp } from './app.ts';
import { attachRealtimeWebSocketServer, getRealtimeStats } from './realtime/wsServer.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 8080);

const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS || 'https://tressles.vercel.app')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean)
);

const rootApp = express();
rootApp.set('trust proxy', 1);

// Apply credentialed CORS before API routes so preflight and responses work from Vercel
rootApp.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin.replace(/\/+$/, ''))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type,Authorization,X-Requested-With,X-Pendiv-Session'
    );
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  next();
});

rootApp.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'tressle-ws',
    ...getRealtimeStats(),
    timestamp: new Date().toISOString(),
  });
});

const apiApp = createApiApp();
rootApp.use(apiApp);

const httpServer = http.createServer(rootApp);
attachRealtimeWebSocketServer(httpServer, apiApp);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Tressle standalone WS server listening on :${PORT}`);
});
