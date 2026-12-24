import { SidebarCount } from '@/shell/sidebar-count';
import { loadBaseCvs } from './load';

/** Si el back no responde, la navegación se muestra sin contador. */
export async function BaseCvCount() {
  const result = await loadBaseCvs();
  return result.ok && <SidebarCount count={result.data.length} label="creados" />;
}
