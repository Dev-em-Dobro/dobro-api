import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'dobro:public';

/**
 * Marca um controller ou rota como público (sem necessidade de x-api-key).
 * Usado para a UI do Swagger e healthcheck.
 */
export const Public = (): MethodDecorator & ClassDecorator =>
  SetMetadata(IS_PUBLIC_KEY, true);
