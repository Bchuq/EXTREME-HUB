"use client";

import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer } from "recharts";
import type { SkillAxis } from "@/lib/types";

const labels: Record<SkillAxis, string> = {
  Physical: "피지컬",
  Memory: "암기",
  "2P": "2인 플레이",
  Flow: "플로우",
  Sync: "싱크",
  Nerve: "침착함",
};

export function SkillRadar({ scores }: { scores: Record<SkillAxis, number> }) {
  const data = (Object.entries(scores) as Array<[SkillAxis, number]>).map(([skill, value]) => ({
    skill: labels[skill],
    value: Math.max(0, Math.min(100, value)),
  }));

  return (
    <div className="radar-wrap">
      <ResponsiveContainer width="100%" height={260} minWidth={0}>
        <RadarChart data={data} outerRadius="68%">
          <PolarGrid stroke="rgba(148,163,184,.35)" />
          <PolarAngleAxis dataKey="skill" tick={{ fill: "#c3cce0", fontSize: 11 }} />
          <Radar dataKey="value" stroke="#9a8cff" fill="#8b7cff" fillOpacity={0.32} strokeWidth={2} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
