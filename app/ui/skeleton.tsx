/** Grey placeholder rows shown while content loads, instead of "Loading…". */
export default function Skeleton({
  rows = 3,
  label = "Loading",
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div className="skeleton" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} className="skeleton-row">
          <span />
          <span />
        </span>
      ))}
    </div>
  );
}
