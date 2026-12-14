export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="cards animate-pulse">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i}>
          <div className="aspect-video rounded-xl bg-[var(--soft)]" />
          <div className="w-2/3 h-4 mt-3 bg-[var(--soft)] rounded" />
        </div>
      ))}
    </div>
  );
}
