export type AredlLevel = {
  id: string;
  name: string;
  position: number | null;
  publisher: string | null;
  verifier: string | null;
  video: string | null;
  length?: string | null;
  tags: string[];
  raw: unknown;
};

export type LeaderboardEntry = {
  userId: string;
  nickname: string;
  avatarUrl: string | null;
  points: number;
  clearCount: number;
};

export type SkillAxis = "Physical" | "Memory" | "2P" | "Flow" | "Sync" | "Nerve";
