import { areaForPath } from '@/shell/areas';
import { AreaPage } from '@/ui/area-page';

export const metadata = { title: 'Versiones · Apply Lane' };

export default function CvVersionsPage() {
  return <AreaPage area={areaForPath('/cv-versions')} />;
}
