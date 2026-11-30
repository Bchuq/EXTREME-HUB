/** Exponential rank score. Higher-ranked (smaller position) levels award more points. */
export function scoreForAredlPosition(position: number): number {
  if (!Number.isFinite(position) || position < 1) return 0;

  const score = 1000 * Math.exp(-(position - 1) / 250);
  return Math.max(1, Math.round(score * 100) / 100);
}

/** Keep only the highest-scoring clear for each level, then sum the best scores. */
export function calculateBestClearTotal(clears: Array<{ levelId: string; points: number }>): number {
  const bestByLevel = new Map<string, number>();

  for (const clear of clears) {
    bestByLevel.set(
      clear.levelId,
      Math.max(bestByLevel.get(clear.levelId) ?? 0, clear.points),
    );
  }

  return Math.round([...bestByLevel.values()].reduce((sum, points) => sum + points, 0) * 100) / 100;
}