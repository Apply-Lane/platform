import { sectionForPath } from '@/shell/sections';
import { SectionPage } from '@/ui/section-page';

export const metadata = { title: 'Versiones · Apply Lane' };

export default function CvVersionsPage() {
  return <SectionPage section={sectionForPath('/versiones')} />;
}
