import { Controller, Get } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { HealthService } from './health.service.js';

/**
 * Salud del back, para Docker y para quien opera la app. No es parte de la API
 * de producto: queda fuera del contrato OpenAPI que usa el front.
 */
@ApiExcludeController()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** El proceso está vivo y atiende pedidos. No mira la base. */
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  /** El back está listo: además llega a la base. Si no, 503. */
  @Get('ready')
  async ready() {
    await this.health.checkDatabase();
    return { status: 'ok' };
  }
}
