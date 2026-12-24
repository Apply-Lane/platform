'use client';

import type { ComponentProps } from 'react';
import { CvTextField } from './cv-text-field';

/** Un link del CV, con el aviso de lo que el papel no enlaza. */
export function CvLinkField(props: Omit<ComponentProps<typeof CvTextField>, 'inputMode' | 'warning' | 'multiline'>) {
  return (
    <CvTextField
      {...props}
      inputMode="url"
      warning={
        /^\s*http:/i.test(props.value ?? '')
          ? 'El CV solo lleva links seguros. Cambiá http:// por https://. Se guarda igual.'
          : 'No parece un link. Usá una dirección que empiece con https:// o con el dominio. Se guarda igual.'
      }
    />
  );
}
