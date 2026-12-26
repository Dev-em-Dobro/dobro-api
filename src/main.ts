import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module';
import { API_KEY_HEADER } from './auth/api-key.guard';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { EnvService } from './config/env.service';

const API_PREFIX = 'api/v1';
const SWAGGER_UI_CDN = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.18.2';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('dobro-api')
    .setDescription(
      'Gateway de conteúdos da plataforma Curseduca. ' +
        'Todos os endpoints (exceto `/health`, `/docs` e `/webhooks`) exigem o header `x-api-key`.',
    )
    .setVersion('1.0')
    .addApiKey({ type: 'apiKey', name: API_KEY_HEADER, in: 'header' }, 'api-key')
    .addTag('Courses')
    .addTag('Lessons')
    .addTag('Health')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
    customCssUrl: [`${SWAGGER_UI_CDN}/swagger-ui.css`],
    customJs: [
      `${SWAGGER_UI_CDN}/swagger-ui-bundle.js`,
      `${SWAGGER_UI_CDN}/swagger-ui-standalone-preset.js`,
    ],
  });

  const env = app.get(EnvService);
  const port = env.port;

  await app.listen(port);
  Logger.log(
    `Dobro API rodando em http://localhost:${port}/${API_PREFIX} — docs em http://localhost:${port}/docs`,
    'Bootstrap',
  );
}

bootstrap();
