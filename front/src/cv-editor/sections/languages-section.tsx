'use client';

import type { CvContent } from '@/api/client';
import { CvTextField } from '../cv-text-field';
import { useSection } from '../editor-context';
import { EditorSection } from '../editor-section';
import { ItemList } from '../items/item-list';

const emptyLanguage = (): CvContent['languages'][number] => ({ id: crypto.randomUUID(), language: '', level: '' });

export function LanguagesSection() {
  const [languages, changeLanguages] = useSection('languages');

  return (
    <EditorSection path="languages" title="Idiomas">
      {languages.length === 0 && (
        <p className="body-6 text-text-secondary">
          Cargá cada idioma con su nivel: nativo, avanzado o el de un examen, como B2.
        </p>
      )}
      <ItemList noun="idioma" items={languages} onChange={changeLanguages} create={emptyLanguage}>
        {(item, { index, change }) => (
          <div className="grid items-start gap-200 @min-[480px]/form:grid-cols-2">
            <CvTextField
              path={`languages.${index}.language`}
              label="Idioma"
              missing="Falta el idioma."
              value={item.language}
              onChange={(language) => change((current) => ({ ...current, language }))}
            />
            <CvTextField
              path={`languages.${index}.level`}
              label="Nivel"
              missing="Falta el nivel."
              value={item.level}
              onChange={(level) => change((current) => ({ ...current, level }))}
            />
          </div>
        )}
      </ItemList>
    </EditorSection>
  );
}
