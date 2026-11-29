import type { SkillAxis } from "@/lib/types";

/** Exact, confirmed AREDL tags only. Do not map Duals to the separate 2P tag. */
export const AREDL_TAG_SKILL_MAP: Partial<Record<string, SkillAxis>> = {
  "Learny": "Memory",
  "Memory": "Memory",
  "2P": "2P",
  "Flow": "Flow",
  "ClickSync": "Sync",
  "Nerve Control": "Nerve",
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
