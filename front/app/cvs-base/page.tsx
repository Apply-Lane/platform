import { sectionForPath } from '@/shell/sections';
import { Button } from '@/ui/button';
import { SectionPage } from '@/ui/section-page';
import { FirstUseSteps } from '@/ui/steps';

export const metadata = { title: 'CVs base · Apply Lane' };

export default function BaseCvsPage() {
  return (
    <SectionPage
      section={sectionForPath('/cvs-base')}
      actions={
        <>
          <Button disabled>Crear CV base</Button>
          <Button variant="secondary" disabled>
            Importar PDF o DOCX
          </Button>
        </>
      }
    >
      <FirstUseSteps />
    </SectionPage>
  );
}
