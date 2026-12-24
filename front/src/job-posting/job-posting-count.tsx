import { loadJobPostings } from './load';

/** Si el back no responde, la navegación se muestra sin contador. */
export async function JobPostingCount() {
  const result = await loadJobPostings();
  if (!result.ok || result.data.length === 0) return null;
  return (
    <span className="min-w-[20px] rounded-full bg-surface-tertiary px-50 text-center caption-4 text-text-primary tabular-nums">
      {result.data.length}
      <span className="sr-only"> guardadas</span>
    </span>
  );
}
