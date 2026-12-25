export function Loading() {
  return (
    <div role="status" aria-label="加载中">
      <div className="h-28 bg-brand" />
      <div className="mx-auto max-w-lg space-y-4 px-5 pt-6">
        <div className="skeleton h-5 w-28 rounded-full" />
        <div className="skeleton h-20 rounded-2xl" />
        <div className="skeleton h-20 rounded-2xl" />
        <div className="skeleton h-20 rounded-2xl" />
      </div>
    </div>
  );
}
