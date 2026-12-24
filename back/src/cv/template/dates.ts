import type { Language } from '../../language/index.js';
import type { CvDateRangeDto } from '../cv-content.dto.js';

// Escritos acá y no con `Intl`: los de ICU cambian con la versión de Node, y el papel no puede cambiar solo.
const MONTHS = {
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const PRESENT = { es: 'Actualidad', en: 'Present' };

/** `YYYY` o `YYYY-MM`. */
export function formatPartialDate(date: string | null | undefined, language: Language): string {
  if (!date) return '';
  const [year, month] = date.split('-');
  return month ? `${MONTHS[language][Number(month) - 1]} ${year}` : year;
}

export function formatDateRange(dates: CvDateRangeDto | undefined, language: Language): string {
  if (!dates) return '';
  const { start, end, current } = dates;
  const from = formatPartialDate(start, language);
  const to = current ? PRESENT[language] : formatPartialDate(end, language);
  return from === to ? from : [from, to].filter(Boolean).join(' – ');
}
