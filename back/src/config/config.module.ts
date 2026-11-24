import { Module, type DynamicModule } from '@nestjs/common';
import { AppConfig } from './config.js';

/**
 * Pone la configuración ya validada a disposición de todos los módulos. La
 * carga la raíz de composición (`createApp`), antes de armar la app.
 */
@Module({})
export class ConfigModule {
  static forRoot(config: AppConfig): DynamicModule {
    return {
      module: ConfigModule,
      global: true,
      providers: [{ provide: AppConfig, useValue: config }],
      exports: [AppConfig],
    };
  }
}
