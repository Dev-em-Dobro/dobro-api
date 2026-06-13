import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { EnvService } from '../config/env.service';

import { IS_PUBLIC_KEY } from './public.decorator';

export const API_KEY_HEADER = 'x-api-key';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly env: EnvService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.headers[API_KEY_HEADER];
    const providedKey = Array.isArray(provided) ? provided[0] : provided;

    if (!providedKey) {
      throw new UnauthorizedException(`Header ${API_KEY_HEADER} ausente`);
    }

    const validKeys = this.env.apiKeys;
    if (!validKeys.includes(providedKey)) {
      throw new UnauthorizedException(`API key inválida`);
    }

    return true;
  }
}
