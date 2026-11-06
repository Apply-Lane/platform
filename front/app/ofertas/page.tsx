import { areaForPath } from '@/shell/areas';
import { AreaPage } from '@/ui/area-page';

export const metadata = { title: 'Ofertas · Apply Lane' };

export default function JobPostingsPage() {
  return <AreaPage area={areaForPath('/ofertas')} />;
}
