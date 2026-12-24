import { isEmail } from 'class-validator';

const PHONE = /^\+?[\d\s().\-/]+$/;
const SCHEME = /^[a-z][a-z\d+.-]*:/i;
/** `ejemplo.com:8080` tiene la forma de un esquema, pero es un dominio con puerto. */
const HOST_WITH_PORT = /^[^\s:/?#]+\.[^\s:/?#]+:\d/;

export function emailHref(value: string): string | null {
  const email = value.trim();
  return isEmail(email) ? `mailto:${encodeURI(email).replace(/[?&#]/g, encodeURIComponent)}` : null;
}

/** Entre 7 y 15 dígitos (E.164), con los separadores que cada uno use. */
export function isPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '').length;
  return PHONE.test(value.trim()) && digits >= 7 && digits <= 15;
}

/** Una dirección como se lee en el papel. Vacía si no hay nada para mostrar, como con un `https://` a medio escribir. */
export function visibleAddress(value = ''): string {
  return value
    .trim()
    .replace(/^(https:\/\/|mailto:|tel:)/i, '')
    .replace(/\/$/, '');
}

/** Solo `https:`, `mailto:` y `tel:` (nota de S2, §10, punto 9). Sin esquema es un email o se toma como `https:`. */
export function linkHref(value: string): string | null {
  const raw = value.trim();
  const email = emailHref(raw);
  if (email) return email;
  const url = URL.parse(SCHEME.test(raw) && !HOST_WITH_PORT.test(raw) ? raw : `https://${raw}`);
  if (!url) return null;
  if (url.protocol === 'https:') return url.hostname.includes('.') ? url.href : null;
  return url.protocol === 'mailto:' || url.protocol === 'tel:' ? url.href : null;
}
