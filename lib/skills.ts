import type { SkillAxis } from "@/lib/types";

/** Exact, confirmed AREDL tags only. Do not map Duals to the separate 2P tag. */
export const AREDL_TAG_SKILL_MAP: Partial<Record<string, SkillAxis>> = {
  // Memory
  "Learny": "Memory",
  "Memory": "Memory",

  // 2P
  "2P": "2P",

  // Flow
  "Flow": "Flow",

  // Sync
  "Clicksync": "Sync",
  "Timings": "Sync",

  // Nerve
  "Nerve Control": "Nerve",

  // Physical
  "High CPS": "Physical",
  "Fast-Paced": "Physical",
  "Slow-Paced": "Physical",
  "Cube": "Physical",
  "Ship": "Physical",
  "Wave": "Physical",
  "Robot": "Physical",
  "Spider": "Physical",
  "UFO": "Physical",
  "New Swing": "Physical",
  "Old Swing": "Physical",
};

export const SKILL_AXES: SkillAxis[] = ["Physical", "Memory", "2P", "Flow", "Sync", "Nerve"];

export function calculateSkillProfile(tagSets: string[][]): Record<SkillAxis, number> {
  const scores: Record<SkillAxis, number> = {
    Physical: 0, Memory: 0, "2P": 0, Flow: 0, Sync: 0, Nerve: 0,
  };
  const counts: Record<SkillAxis, number> = { ...scores };
  for (const tags of tagSets) {
    const assigned = new Set<SkillAxis>();
    for (const tag of tags) {
      const axis = AREDL_TAG_SKILL_MAP[tag.trim()];
      if (axis) assigned.add(axis);
    }
    for (const axis of assigned) {
      scores[axis] += 1;
      counts[axis] += 1;
    }
  }
  const max = Math.max(1, ...Object.values(counts));
  for (const axis of SKILL_AXES) scores[axis] = Math.round((counts[axis] / max) * 100);
  return scores;
}


/** Geometry Dash game-mode radar axes (8 modes, including Swing). */
export const GAME_MODE_LABELS: Record<string, string> = {
  cube: "큐브",
  ship: "비행선",
  ball: "볼",
  ufo: "UFO",
  wave: "웨이브",
  robot: "로봇",
  spider: "스파이더",
  swing: "스윙",
};

const GAME_MODE_TAGS: Record<string, string[]> = {
  cube: ["cube"],
  ship: ["ship"],
  ball: ["ball"],
  ufo: ["ufo"],
  wave: ["wave"],
  robot: ["robot"],
  spider: ["spider"],
  swing: ["swing", "new swing", "old swing"],
};

export function calculateGameModeSkillProfile(tagSets: string[][]): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(
    Object.keys(GAME_MODE_LABELS).map((mode) => [mode, 0]),
  );
  for (const tags of tagSets) {
    const normalized = tags.map((tag) => tag.trim().toLowerCase());
    for (const [mode, aliases] of Object.entries(GAME_MODE_TAGS)) {
      if (aliases.some((tag) => normalized.includes(tag))) counts[mode] += 1;
    }
  }
  const max = Math.max(1, ...Object.values(counts));
  return Object.fromEntries(
    Object.entries(counts).map(([mode, count]) => [mode, Math.round((count / max) * 100)]),
  );
}
