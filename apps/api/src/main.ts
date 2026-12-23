import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const frontendOrigin = config.getOrThrow<string>('PINGWISE_FRONTEND_ORIGIN');

  app.setGlobalPrefix('api');
  app.enableCors({ origin: [frontendOrigin], credentials: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = config.get<number>('PORT', 3001);
  await app.listen(port);
  Logger.log(`Pingwise API listening on http://localhost:${port}/api`, 'Bootstrap');
}

void bootstrap();
