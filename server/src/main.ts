import 'reflect-metadata';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { RequestMethod } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';
import { McpService } from './mcp/mcp.service';
import { setupSwagger } from './swagger';

/** Loads root/local .env files in dev without overriding explicit environment variables. */
function loadLocalEnvFiles(): void {
  const candidates = [path.resolve(process.cwd(), '.env'), path.resolve(process.cwd(), '..', '.env')];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = val;
    }
  }
}

async function bootstrap() {
  loadLocalEnvFiles();
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api', {
    exclude: [{ path: 'mcp', method: RequestMethod.ALL }],
  });
  app.enableCors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders:
      'Content-Type, Authorization, x-api-key, x-admin-token, x-profile-id, Mcp-Session-Id, Accept',
    exposedHeaders: 'Mcp-Session-Id',
  });
  app.use(json({ limit: '35mb' }));
  app.use(urlencoded({ extended: true, limit: '35mb' }));

  const swaggerDoc = setupSwagger(app);
  app.get(McpService).syncWithOpenApi(swaggerDoc);

  const port = Number(process.env.PORT || 3050);
  await app.listen(port);
  console.log(`🦸 Lemon Heroes API listening on http://localhost:${port}/api`);
  console.log(`📘 Swagger UI: http://localhost:${port}/api/docs`);
  console.log(`🔌 Heroes MCP (Streamable HTTP): http://localhost:${port}/mcp`);
}

void bootstrap();
