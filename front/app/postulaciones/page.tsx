import { areaForPath } from '@/shell/areas';
import { AreaPage } from '@/ui/area-page';

export const metadata = { title: 'Postulaciones · Apply Lane' };

export default function ApplicationsPage() {
  return <AreaPage area={areaForPath('/postulaciones')} />;
}
