import { cn } from '@/utils/cn';

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        'animate-pulse rounded bg-gradient-to-r from-neutral-200 via-neutral-100 to-neutral-200 bg-[length:200%_100%] animate-shimmer',
        className
      )}
    />
  );
}

// Restaurant card skeleton
export function RestaurantCardSkeleton() {
  return (
    <div className="card overflow-hidden p-0">
      <Skeleton className="h-48 w-full rounded-none" />
      <div className="p-4">
        <Skeleton className="h-6 w-3/4 mb-2" />
        <Skeleton className="h-4 w-1/2 mb-4" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-16" />
          <Skeleton className="h-6 w-20" />
        </div>
      </div>
    </div>
  );
}

// Table skeleton
export function TableSkeleton() {
  return (
    <div className="flex gap-4 p-4 border border-neutral-200 rounded-2xl bg-white">
      <Skeleton className="h-12 w-12 rounded-full" />
      <div className="flex-1">
        <Skeleton className="h-5 w-24 mb-2" />
        <Skeleton className="h-4 w-32" />
      </div>
    </div>
  );
}

// Menu item skeleton
export function MenuItemSkeleton() {
  return (
    <div className="flex gap-4 p-4 border border-neutral-200 rounded-2xl bg-white">
      <Skeleton className="h-24 w-24 rounded-lg" />
      <div className="flex-1">
        <Skeleton className="h-5 w-3/4 mb-2" />
        <Skeleton className="h-4 w-full mb-2" />
        <Skeleton className="h-4 w-1/4" />
      </div>
    </div>
  );
}

// Dashboard stat skeleton
export function StatCardSkeleton() {
  return (
    <div className="card">
      <Skeleton className="h-4 w-24 mb-2" />
      <Skeleton className="h-8 w-16" />
    </div>
  );
}
