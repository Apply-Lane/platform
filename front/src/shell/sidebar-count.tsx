export function SidebarCount({ count, label }: { count: number; label: string }) {
  if (count === 0) return null;
  return (
    <span className="min-w-[20px] rounded-full bg-surface-tertiary px-50 text-center caption-4 text-text-primary tabular-nums">
      {count}
      <span className="sr-only"> {label}</span>
    </span>
  );
}
