const SIZES = {
  xs: "size-6 text-[11px]",
  sm: "size-9 text-[15px]",
  md: "size-11 text-[17px]",
  lg: "size-14 text-[21px]",
} as const;

/** First character of the name, on the person's colour in a group or on ink elsewhere. */
export function Avatar({
  name,
  color,
  size = "sm",
  className = "",
}: {
  name: string;
  color?: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-grid shrink-0 place-items-center rounded-full font-semibold ${SIZES[size]} ${color ? "solid" : "bg-fill-strong text-ink"} ${className}`}
      style={color ? { ["--c" as string]: color } : undefined}
    >
      {Array.from(name.trim())[0] ?? "?"}
    </span>
  );
}
