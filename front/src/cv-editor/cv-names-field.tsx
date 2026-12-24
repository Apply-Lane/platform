'use client';

import { useState } from 'react';
import { afterPress } from './after-press';
import { CvTextField } from './cv-text-field';
import { splitNames } from './items/skill-text';

/** Un nombre que ya tenía una coma, como los que escribe la IA, sigue siendo uno solo mientras no se lo edite. */
function splitKeeping(text: string, names: string[]): string[] {
  const whole = names.filter((name) => splitNames(name).length > 1).sort((a, b) => b.length - a.length);
  const mark = (index: number) => String.fromCharCode(0xe000 + index);
  const marked = whole.reduce((current, name, index) => current.replaceAll(name, () => mark(index)), text);
  return splitNames(marked).map((name) =>
    whole.reduce((current, original, index) => current.replaceAll(mark(index), () => original), name),
  );
}

/**
 * Una lista de nombres sueltos en un solo campo, separados por comas: las tecnologías de un proyecto. Mientras se escribe
 * queda como se tipeó; al salir se muestra como quedó guardada.
 */
export function CvNamesField({
  path,
  label,
  value,
  onChange,
}: {
  path: string;
  label: string;
  value: string[];
  onChange: (names: string[]) => void;
}) {
  const [typed, setTyped] = useState<{ text: string; names: string[] }>();
  // El documento también cambia por otro lado, como al descartar: lo tipeado ya no vale.
  if (typed && typed.names !== value) setTyped(undefined);

  return (
    <div onBlur={() => afterPress(() => setTyped(undefined))} className="contents">
      <CvTextField
        path={path}
        label={label}
        multiline="paragraph"
        value={typed ? typed.text : value.join(', ')}
        onChange={(text) => {
          const names = splitKeeping(text, value);
          const same = names.length === value.length && names.every((name, index) => name === value[index]);
          setTyped({ text, names: same ? value : names });
          if (!same) onChange(names);
        }}
      />
    </div>
  );
}
