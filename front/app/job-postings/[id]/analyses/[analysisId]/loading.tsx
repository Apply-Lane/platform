import { Skeleton } from '@/ui/skeleton';

export default function Loading() {
  return (
    <div role="status" aria-label="Cargando el análisis" className="flex flex-col gap-300">
      <div className="flex flex-col gap-50">
        <Skeleton className="h-500 w-[420px] max-w-full rounded-r8" />
        <Skeleton className="h-[20px] w-[480px] max-w-full rounded-r4" />
      </div>
      <div className="grid items-start gap-300 @min-[900px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {['parsing', 'requirements'].map((category) => (
          <div key={category} className="flex flex-col gap-300 card">
            <Skeleton className="h-[28px] w-[120px] rounded-r4" />
            {[1, 2, 3].map((row) => (
              <div key={row} className="flex gap-100">
                <Skeleton className="size-[24px] shrink-0 rounded-full" />
                <div className="flex min-w-0 flex-1 flex-col gap-75">
                  <Skeleton className="h-[20px] w-[50%] rounded-r4" />
                  <Skeleton className="h-[20px] w-[85%] rounded-r4" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
