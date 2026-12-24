/** Las reglas de una fecha del CV, `YYYY` o `YYYY-MM`: las usan los avisos del editor y el análisis. */

/** Hasta diez años en el futuro: una fecha del CV puede ser la prevista. */
export function isPlausibleDate(date: string, currentYear: number): boolean {
  const year = Number(date.slice(0, 4));
  return year >= 1900 && year <= currentYear + 10;
}

/** Si una de las dos no tiene mes, se comparan los años. */
export function isBefore(date: string, other: string): boolean {
  const precision = Math.min(date.length, other.length);
  return date.slice(0, precision) < other.slice(0, precision);
}
