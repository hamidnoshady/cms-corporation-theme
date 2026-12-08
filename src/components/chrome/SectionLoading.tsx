import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="page-shell py-24" aria-busy="true">
      <Skeleton className="mx-auto h-5 w-32" />
      <Skeleton className="mx-auto mt-6 h-16 max-w-xl" />
      <Skeleton className="mx-auto mt-6 h-8 max-w-md" />
      <Skeleton className="mt-12 h-80 w-full" />
    </div>
  );
}
