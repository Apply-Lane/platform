import { Module } from '@nestjs/common';
import { AppConfig, FAKE_PDF } from '../config/index.js';
import { FakePdfClient } from './fake-pdf-client.js';
import { HttpPdfClient } from './http-pdf-client.js';
import { PdfClient } from './pdf-client.js';

@Module({
  providers: [
    {
      provide: PdfClient,
      inject: [AppConfig],
      useFactory: ({ pdfUrl }: AppConfig): PdfClient =>
        pdfUrl === FAKE_PDF ? new FakePdfClient() : new HttpPdfClient(pdfUrl),
    },
  ],
  exports: [PdfClient],
})
export class PdfModule {}
