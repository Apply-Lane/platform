import { sectionForPath } from '@/shell/sections';
import { SectionPage } from '@/ui/section-page';
import { FirstUseSteps } from '@/ui/steps';

export default function HomePage() {
  return (
    <SectionPage section={sectionForPath('/')}>
      <FirstUseSteps />
    </SectionPage>
  );
}
