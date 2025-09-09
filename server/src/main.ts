import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  // Enable CORS
  app.enableCors({
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global prefix
  app.setGlobalPrefix('api/v1');

  const port = configService.get('app.port', 3000);
  await app.listen(port);
  
  console.log(`🚀 Email Management API is running on: http://localhost:${port}/api/v1`);
  console.log(`📧 Email accounts endpoint: http://localhost:${port}/api/v1/email-accounts`);
  console.log(`🔄 Email sync endpoint: http://localhost:${port}/api/v1/email-sync`);
  console.log(`🔍 Email search endpoint: http://localhost:${port}/api/v1/email-search`);
}

bootstrap();
