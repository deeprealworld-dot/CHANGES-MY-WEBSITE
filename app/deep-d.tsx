// The DeepWebStudios symbol: a D whose opening shows an inner wall, so you look into it.
// Colours come from CSS so one drawing works on every background: the face is currentColor,
// the wall is --deep-d-wall (blue unless a parent sets it).
export function DeepD({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} focusable="false" viewBox="0 0 200 220">
      {/* The wall runs a little way under the face so no hairline shows where they meet. */}
      <path d="M42 38H104A58 58 0 0 1 158.915 77.335L149.447 80.553A48 48 0 0 0 134 78H82V182H42Z" fill="var(--deep-d-wall, #2563eb)" />
      <path d="M0 0H108A92 92 0 0 1 200 92V128A92 92 0 0 1 108 220H0ZM52 48V172H104A48 48 0 0 0 152 124V96A48 48 0 0 0 104 48Z" fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
