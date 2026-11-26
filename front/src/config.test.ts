import { describe, expect, it } from 'vitest';
import { parseServerConfig } from './config';

describe('parseServerConfig', () => {
  it('sin API_URL falla y nombra la variable', () => {
    expect(() => parseServerConfig({})).toThrow(/API_URL falta/);
  });

  it.each(['backend:3001', 'ftp://backend:3001', 'http://'])(
    'con API_URL «%s» falla porque no es una URL http(s)',
    (value) => {
      expect(() => parseServerConfig({ API_URL: value })).toThrow(/API_URL no es válida/);
    },
  );

  it('con una URL http(s) devuelve la URL del back, sin barra final', () => {
    expect(parseServerConfig({ API_URL: 'http://backend:3001/' })).toEqual({ apiUrl: 'http://backend:3001' });
  });
});
