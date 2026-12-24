/** Hoy para el usuario, solo en el navegador. `toISOString` da el día en UTC: en Argentina, después de las 21 ya es mañana. */
export function localToday(): string {
  const now = new Date();
  const [month, day] = [now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0'));
  return `${now.getFullYear()}-${month}-${day}`;
}
