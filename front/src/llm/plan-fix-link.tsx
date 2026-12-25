import Link from 'next/link';
import type { ProblemCode } from '@/api/problem';
import { CHATGPT_USAGE_URL, LLM_SETTINGS_PATH, planFix } from './provider';

const link = 'rounded-r4 body-6 text-text-primary underline underline-offset-2 focus-ring';

/** Donde se usa el LLM: a dónde ir si el problema es del plan de ChatGPT. */
export function PlanFixLink({ code }: { code: ProblemCode | null }) {
  const fix = planFix(code);
  if (!fix) return null;
  if (fix === 'manage_usage') {
    return (
      <a href={CHATGPT_USAGE_URL} target="_blank" rel="noreferrer" className={link}>
        Administrar uso en ChatGPT
      </a>
    );
  }
  return (
    // En otra pestaña: en esta puede haber una oferta sin guardar.
    <Link href={LLM_SETTINGS_PATH} target="_blank" className={link}>
      {fix === 'reconnect' ? 'Volver a conectar ChatGPT' : 'Cambiar la conexión'}
    </Link>
  );
}
