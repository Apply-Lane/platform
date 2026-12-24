import type { ReactNode } from 'react';
import { Skeleton } from '@/ui/skeleton';

/** La barra queda a la vista al bajar, y tiene lugar para un botón: que aparezca no corre el formulario. Con lugar para dos columnas, la vista previa también, con su propio scroll. */
export function EditorLayout({ toolbar, form, preview }: { toolbar: ReactNode; form: ReactNode; preview: ReactNode }) {
  return (
    <div className="flex flex-col gap-200">
      <div className="sticky top-[64px] z-[5] flex min-h-[60px] items-center rounded-r24 px-200 py-75 glass">
        {toolbar}
      </div>
      <div className="grid items-start gap-300 @min-[860px]:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="@container/form flex min-w-0 flex-col gap-300">{form}</div>
        <div className="flex min-w-0 flex-col @min-[860px]:sticky @min-[860px]:top-[140px] @min-[860px]:max-h-[calc(100dvh-164px)]">
          {preview}
        </div>
      </div>
    </div>
  );
}

export function EditorSkeleton() {
  return (
    <div role="status" aria-label="Cargando el CV" className="flex flex-col gap-300">
      <div className="flex flex-col gap-50">
        <Skeleton className="h-500 w-[280px] max-w-full rounded-r8" />
        <Skeleton className="h-[20px] w-[320px] max-w-full rounded-r4" />
      </div>
      <EditorLayout
        toolbar={<Skeleton className="h-[20px] w-[96px] rounded-r4" />}
        form={
          <>
            <div className="flex flex-col gap-200 card">
              <Skeleton className="h-[28px] w-[96px] rounded-r4" />
              <div className="grid gap-200 @min-[480px]/form:grid-cols-2">
                {[1, 2, 3, 4, 5].map((field) => (
                  <div key={field} className="flex flex-col gap-50">
                    <Skeleton className="h-[20px] w-[96px] rounded-r4" />
                    <Skeleton className="h-500 w-full rounded-r12" />
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-200 card">
              <Skeleton className="h-[28px] w-[96px] rounded-r4" />
              <Skeleton className="h-[144px] w-full rounded-r12" />
            </div>
          </>
        }
        preview={
          <div className="flex flex-col gap-100">
            <Skeleton className="h-[28px] w-[128px] rounded-r4" />
            <Skeleton className="h-[680px] w-full rounded-r8" />
          </div>
        }
      />
    </div>
  );
}
