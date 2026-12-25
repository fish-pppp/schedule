const LANES = [
  { name: "哲", color: "#c6533a", blocks: [[0, 24], [70, 30]] },
  { name: "鹿", color: "#1f6f68", blocks: [[8, 30], [78, 22]] },
  { name: "熊", color: "#3d5a80", blocks: [[0, 16], [22, 19], [66, 20]] },
  { name: "溪", color: "#8c4a6f", blocks: [[14, 22], [72, 28]] },
] as const;

/** What the product does, as a picture: four busy days and the one stretch they share. */
export function OverlapArt({ className = "h-56" }: { className?: string }) {
  return (
    <div className={`relative flex gap-2.5 ${className}`} aria-hidden="true">
      {LANES.map((lane) => (
        <div key={lane.name} className="flex min-w-0 flex-1 flex-col items-center gap-2" style={{ ["--c" as string]: lane.color }}>
          <span className="solid grid size-9 shrink-0 place-items-center rounded-full text-[15px] font-semibold">{lane.name}</span>
          <div className="relative w-full flex-1">
            {lane.blocks.map(([top, height]) => (
              <span
                key={top}
                className="solid absolute inset-x-0 rounded-xl"
                style={{ top: `${top}%`, height: `${height}%` }}
              />
            ))}
          </div>
        </div>
      ))}
      <div className="absolute inset-x-0 top-11 bottom-0">
        <span className="absolute -inset-x-2 top-[44%] grid h-[19%] place-items-center rounded-2xl bg-white text-[16px] font-bold">
          这会儿都有空
        </span>
      </div>
    </div>
  );
}
