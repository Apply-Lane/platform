import { NextResponse, type NextRequest } from 'next/server';
import { isKnownHost } from './src/api/known-host';

/** Va antes de toda página, acción y route handler: sin esto, un dominio ajeno que apunte acá leería los CVs. */
export function proxy({ headers }: NextRequest) {
  if (isKnownHost(headers)) return NextResponse.next();
  return new NextResponse('Apply Lane solo se abre desde esta máquina, en localhost.', { status: 403 });
}
