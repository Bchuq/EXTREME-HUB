import type { AredlLevel } from "@/lib/types";

const API_BASE = (process.env.AREDL_API_BASE ?? "https://api.aredl.net/v2/api/aredl").replace(/\/$/, "");

type UnknownRecord = Record<string, unknown>;
function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function firstString(record: UnknownRecord, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return null;
}
function firstNumber(record: UnknownRecord, keys: string[]): number | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  }
  return null;
}
function extractRows(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!isRecord(payload)) return [];
  for (const key of ["data", "levels", "results", "items"]) {
    const candidate = payload[key];
    if (Array.isArray(candidate)) return candidate;
    if (isRecord(candidate)) {
      for (const nestedKey of ["data", "levels", "results", "items"]) {
        if (Array.isArray(candidate[nestedKey])) return candidate[nestedKey] as unknown[];
      }
    }
  }
  return [];
}
function normalizeLevel(value: unknown, index: number): AredlLevel | null {
  if (!isRecord(value)) return null;
  const id = firstString(value, ["id", "level_id", "levelID", "are id", "position", "rank"]);
  const name = firstString(value, ["name", "level_name", "title"]);
  if (!id || !name) return null;
  const tagValue = value.tags;
  const tags = Array.isArray(tagValue)
    ? tagValue.flatMap((tag) => typeof tag === "string" ? [tag] : isRecord(tag) && typeof tag.name === "string" ? [tag.name] : [])
    : [];
  return {
    id,
    name,
    position: firstNumber(value, ["position", "rank", "list_position"]) ?? (index + 1),
    publisher: firstString(value, ["publisher", "publisher_name", "creator"]),
    verifier: firstString(value, ["verifier", "verifier_name"]),
    video: firstString(value, ["video", "video_url", "youtube_url"]),
    length: firstString(value, ["length", "level_length", "length_category"]),
    tags,
    raw: value,
  };
}

export async function getAredlLevels(search = ""): Promise<AredlLevel[]> {
  const url = new URL(`${API_BASE}/levels`);
  if (search.trim()) url.searchParams.set("search", search.trim());
  const response = await fetch(url, { next: { revalidate: 300 } });
  if (!response.ok) throw new Error(`AREDL API returned ${response.status}`);
  const payload: unknown = await response.json();
  return extractRows(payload).map(normalizeLevel).filter((level): level is AredlLevel => level !== null);
}
