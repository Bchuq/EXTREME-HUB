"use client";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer } from "recharts";

const defaultLabels: Record<string, string> = {
  Physical: "피지컬", Memory: "암기", "2P": "2인 플레이",
  Flow: "플로우", Sync: "싱크", Nerve: "침착함",
};

export function SkillRadar({
  scores,
  labels = defaultLabels,
}: {
  scores: Record<string, number>;
  labels?: Record<string, string>;
}) {
  const data = Object.entries(scores).map(([skill, value]) => ({
    skill: labels[skill] ?? skill,
    value,
  }));

  return (
    <div className="radar-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="rgba(148,163,184,.22)" />
          <PolarAngleAxis dataKey="skill" tick={{ fill: "#aebbd0", fontSize: 11 }} />
          <Radar dataKey="value" stroke="#8b7cff" fill="#8b7cff" fillOpacity={0.28} strokeWidth={2} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
