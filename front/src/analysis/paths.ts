import type { Analysis, AnalysisSummary, CvLocation } from '@/api/client';
import { editorPath } from '@/cv-editor/save-content';

export const analysisPath = ({ jobPostingId, id }: Pick<AnalysisSummary, 'jobPostingId' | 'id'>) =>
  `/job-postings/${jobPostingId}/analyses/${id}`;

/**
 * El editor abre con el foco en lo que va después del `#`: la ruta de un campo o el id de un elemento. Si el CV cambió,
 * el índice de una ruta puede ser ya el de otro elemento, y va el id. `null` si el elemento ya no está.
 */
export function cvLocationPath(
  { cvId, cvChanged, removedElementIds }: Pick<Analysis, 'cvId' | 'cvChanged' | 'removedElementIds'>,
  { field, elementId }: CvLocation,
): string | null {
  if (elementId && removedElementIds.includes(elementId)) return null;
  const target = cvChanged && elementId ? elementId : field.replace(/^content\./, '');
  return `${editorPath(cvId)}#${target}`;
}
