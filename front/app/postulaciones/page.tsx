import { sectionForPath } from '@/shell/sections';
import { SectionPage } from '@/ui/section-page';

export const metadata = { title: 'Postulaciones · Apply Lane' };

export default function ApplicationsPage() {
  return <SectionPage section={sectionForPath('/postulaciones')} />;
}
