import { SidebarCount } from '@/shell/sidebar-count';
import { loadJobPostings } from './load';

/** Si el back no responde, la navegación se muestra sin contador. */
export async function JobPostingCount() {
  const result = await loadJobPostings();
  return result.ok && <SidebarCount count={result.data.length} label="guardadas" />;
}
