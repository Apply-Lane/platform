import { sectionForPath } from '@/shell/sections';
import { SectionPage } from '@/ui/section-page';

export const metadata = { title: 'Ofertas · Apply Lane' };

export default function JobPostingsPage() {
  return <SectionPage section={sectionForPath('/ofertas')} />;
}
