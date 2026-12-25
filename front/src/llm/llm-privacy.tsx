import type { LlmSettings } from '@/api/client';
import { PROVIDER_NAMES } from './provider';

const paragraph = 'body-6 max-w-[640px] text-pretty text-text-secondary';

/** Dice solo lo que ya se envía. Cada ticket que manda algo más al proveedor suma su línea acá. */
export function LlmPrivacy({ settings }: { settings: LlmSettings | null }) {
  const name = settings && PROVIDER_NAMES[settings.provider];
  return (
    <section aria-labelledby="llm-privacy" className="flex flex-col gap-75 card">
      <h2 id="llm-privacy" className="title-2 text-text-primary">
        Qué se le envía a {name ?? 'cada proveedor'}
      </h2>
      {settings?.credentialType !== 'api_key' && (
        <p className={paragraph}>
          Al conectar ChatGPT, OpenAI le da a Apply Lane un permiso para usar tu plan. Queda en esta máquina, cifrado, y
          es lo único que se manda al probar la conexión o guardar un modelo. Tu nombre y tu email no se guardan.
        </p>
      )}
      {settings?.credentialType !== 'chatgpt_plan' && (
        <p className={paragraph}>
          Al probar la conexión o guardar, solo tu API key, para pedirle a Claude la lista de modelos. La que guardás
          queda en esta máquina, cifrada.
        </p>
      )}
      <p className={paragraph}>
        Al pegar una oferta o tocar «Completar datos{name && ` con ${name}`}», el texto de la oferta, para sacar de ahí
        la empresa, el puesto, el lugar y la fecha de publicación.
      </p>
    </section>
  );
}
