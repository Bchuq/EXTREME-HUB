/** Exponential rank score. Higher-ranked (smaller position) levels award more points. */
export function scoreForAredlPosition(position: number, device: "PC" | "Mobile" | "iPad" = "PC"): number {
  if (!Number.isFinite(position) || position < 1) return 0;
  const normalized = Math.max(0, 1 - (position - 1) / 1500);
  const base = Math.max(1, Math.round(1000 * Math.pow(normalized, 2.25) * 100) / 100);
  return Math.round(base * (device === "Mobile" ? 1.1 : 1) * 100) / 100;
}

/** Keep only the highest-scoring clear for each level, then sum the best scores. */
export function calculateBestClearTotal(clears: Array<{ levelId: string; points: number }>): number {
  const bestByLevel = new Map<string, number>();
  for (const clear of clears) {
    bestByLevel.set(clear.levelId, Math.max(bestByLevel.get(clear.levelId) ?? 0, clear.points));
  }
  return Math.round([...bestByLevel.values()].reduce((sum, points) => sum + points, 0) * 100) / 100;
}
