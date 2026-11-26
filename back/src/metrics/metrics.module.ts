import { Module } from '@nestjs/common';
import { MetricsService } from './metrics.service.js';

/**
 * El registro de eventos de las métricas. Lo importa el módulo que registra un
 * hecho, para usar `MetricsService.record`.
 */
@Module({ providers: [MetricsService], exports: [MetricsService] })
export class MetricsModule {}
