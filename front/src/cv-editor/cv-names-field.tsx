'use client';

import { useState } from 'react';
import { CvTextField } from './cv-text-field';
import { splitNames } from './items/skill-text';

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
    <div onBlur={() => setTyped(undefined)} className="contents">
      <CvTextField
        path={path}
        label={label}
        multiline="paragraph"
        value={typed ? typed.text : value.join(', ')}
        onChange={(text) => {
          const names = splitNames(text);
          const same = names.length === value.length && names.every((name, index) => name === value[index]);
          setTyped({ text, names: same ? value : names });
          if (!same) onChange(names);
        }}
      />
    </div>
  );
}
