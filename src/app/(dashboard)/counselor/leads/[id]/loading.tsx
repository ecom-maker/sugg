/** Skeleton shown while the lead page loads, laid out like the real page. */
function Bar({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-muted ${className}`} />;
}

export default function LeadDetailLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16" aria-busy="true" aria-label="Loading lead">
      <Bar className="h-4 w-40" />
      <div className="rounded-2xl border bg-card p-6 flex items-start gap-4">
        <div className="h-16 w-16 rounded-full bg-muted animate-pulse" />
        <div className="flex-1 space-y-3">
          <Bar className="h-7 w-64" />
          <Bar className="h-4 w-80" />
          <div className="flex gap-2 pt-1">
            <Bar className="h-8 w-20 rounded-full" />
            <Bar className="h-8 w-28 rounded-full" />
            <Bar className="h-8 w-24 rounded-full" />
          </div>
        </div>
      </div>
      <Bar className="h-20 w-full rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] items-start">
        <div className="space-y-6 lg:col-start-2 lg:row-start-1">
          <Bar className="h-80 w-full rounded-2xl" />
          <Bar className="h-64 w-full rounded-2xl" />
        </div>
        <div className="space-y-6 lg:col-start-1 lg:row-start-1">
          <Bar className="h-48 w-full rounded-2xl" />
          <Bar className="h-56 w-full rounded-2xl" />
          <Bar className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
