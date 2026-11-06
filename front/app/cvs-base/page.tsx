import { areaForPath } from '@/shell/areas';
import { Button } from '@/ui/button';
import { AreaPage } from '@/ui/area-page';
import { FirstUseSteps } from '@/ui/steps';

export const metadata = { title: 'CVs base · Apply Lane' };

export default function BaseCvsPage() {
  return (
    <AreaPage
      area={areaForPath('/cvs-base')}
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
    </AreaPage>
  );
}
