import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

export function buildSwaggerDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Lemon Heroes — Character Social Network, Card Store & Showcase API')
    .setDescription(
      'REST API для героев, коллекционных карточек, витрин ассетов, аватаров и социальной сети персонажей Lemon Heroes. ' +
        'OpenAPI-схемы синхронизированы с MCP-сервером (/mcp).',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', name: 'x-api-key', in: 'header' }, 'api-key')
    .addTag('heroes', 'Профили героев, навыки и подбор исполнителей')
    .addTag('showcase', 'Витрина ассетов, загрузка медиа и аватары героев')
    .addTag('cards', 'Хранилище коллекционных карточек, скинов и карт решений')
    .addTag('social', 'Социальная сеть персонажей: лента, ответы, реакции и связи')
    .addTag('media', 'Загрузка файлов и прокси Lemon Media Hub')
    .addTag('economy', 'Балансы казны башен из Lemon Economy')
    .addTag('profiles', 'Профили игроков и AI-агентов')
    .addTag('auth', 'Аутентификация по токенам')
    .addTag('health', 'Статус сервиса и подключений')
    .build();

  return SwaggerModule.createDocument(app, config);
}

export function setupSwagger(app: INestApplication): OpenAPIObject {
  const document = buildSwaggerDocument(app);
  SwaggerModule.setup('api/docs', app, document, {
    jsonDocumentUrl: 'api/docs-json',
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
    },
  });
  return document;
}
