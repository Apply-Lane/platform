/** Un mes del calendario como un entero corrido, para restar y comparar. */
export type Month = number;

/** Un período con los dos meses incluidos. */
export interface Period {
  from: Month;
  to: Month;
}

/** `date` es `YYYY-MM` o `YYYY-MM-DD`. */
export function toMonth(date: string): Month {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
}

export function formatMonth(month: Month): string {
  return `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}`;
}
