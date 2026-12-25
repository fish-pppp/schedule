export const GROUP_COLORS = [
  "#c6533a",
  "#2f6f6a",
  "#6b5bb8",
  "#3d5a80",
  "#b8436f",
  "#5c7a3a",
  "#2f7fb0",
  "#8c4a6f",
] as const;

export function groupColor(index: number): string {
  return GROUP_COLORS[index % GROUP_COLORS.length] ?? GROUP_COLORS[0];
}

export const MEMBER_COLORS = [
  "#c6533a",
  "#1f6f68",
  "#3d5a80",
  "#8a5314",
  "#8c4a6f",
  "#4d6b2f",
  "#2c5f8a",
  "#7a4030",
  "#5c4788",
  "#0e6a72",
] as const;

export function memberColor(index: number): string {
  return MEMBER_COLORS[index % MEMBER_COLORS.length] ?? MEMBER_COLORS[0];
}

/** Same depth as the `.solid` class, as a plain hex for the browser's theme colour. */
export function deepColor(hex: string): string {
  const part = (at: number) =>
    Math.round(parseInt(hex.slice(at, at + 2), 16) * 0.78)
      .toString(16)
      .padStart(2, "0");
  return `#${part(1)}${part(3)}${part(5)}`;
}
