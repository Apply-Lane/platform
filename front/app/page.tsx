import { areaForPath } from '@/shell/areas';
import { AreaPage } from '@/ui/area-page';
import { FirstUseSteps } from '@/ui/steps';

export default function HomePage() {
  return (
    <AreaPage area={areaForPath('/')}>
      <FirstUseSteps />
    </AreaPage>
  );
}
