import { NextRequest, NextResponse } from "next/server";

type RawLevel = Record<string, unknown>;

function asRecord(value: unknown): RawLevel {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as RawLevel)
    : {};
}

function firstString(record: RawLevel, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];

    if (typeof value === "string" && value.trim()) return value.trim();

    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
  }

  return null;
}

function extractRows(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;

  const root = asRecord(payload);

  for (const key of ["levels", "data", "results", "items"]) {
    const value = root[key];

    if (Array.isArray(value)) return value;

    const nested = asRecord(value);

    for (const nestedKey of ["levels", "data", "results", "items"]) {
      if (Array.isArray(nested[nestedKey])) {
        return nested[nestedKey] as unknown[];
      }
    }
  }

  return [];
}

function normalizeTag(tag: unknown): string | null {
  if (typeof tag === "string") return tag;

  const record = asRecord(tag);
  return firstString(record, ["name", "tag", "title"]);
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;

    const requestedPage = Number(searchParams.get("page") ?? 1);
    const requestedPageSize = Number(searchParams.get("limit") ?? 25);

    const page = Number.isFinite(requestedPage)
      ? Math.max(1, Math.floor(requestedPage))
      : 1;

    const pageSize = Number.isFinite(requestedPageSize)
      ? Math.min(100, Math.max(1, Math.floor(requestedPageSize)))
      : 25;

    const response = await fetch(
      "https://api.aredl.net/v2/api/aredl/levels",
      {
        next: { revalidate: 900 },
        headers: { Accept: "application/json" },
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: `AREDL API 오류 (${response.status})` },
        { status: 502 },
      );
    }

    const payload: unknown = await response.json();

    const normalized = extractRows(payload).flatMap((item, index) => {
      const record = asRecord(item);
      const name = firstString(record, [
        "name",
        "level_name",
        "levelName",
        "title",
      ]);

      if (!name) return [];

      const rawTags = Array.isArray(record.tags) ? record.tags : [];

      const tags = rawTags
        .map(normalizeTag)
        .filter((tag): tag is string => tag !== null);

      const positionValue =
        record.position ?? record.rank ?? record.list_position;

      const position =
        typeof positionValue === "number"
          ? positionValue
          : typeof positionValue === "string" &&
              Number.isFinite(Number(positionValue))
            ? Number(positionValue)
            : index + 1;

      return [
        {
          id:
            firstString(record, ["id", "level_id", "levelId", "levelID"]) ??
            String(index + 1),
          name,
          position,
          tags,
          publisher: firstString(record, [
            "publisher",
            "publisher_name",
            "creator",
          ]),
          video: firstString(record, [
            "video",
            "video_url",
            "youtube_url",
          ]),
        },
      ];
    });

    const query = (searchParams.get("q") ?? "").trim().toLowerCase();

    const filtered = query
      ? normalized.filter((level) =>
          level.name.toLowerCase().includes(query),
        )
      : normalized;

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const currentPage = Math.min(page, totalPages);

    const startIndex = (currentPage - 1) * pageSize;
    const levels = filtered.slice(startIndex, startIndex + pageSize);

    return NextResponse.json({
      levels,
      total,
      page: currentPage,
      pageSize,
      totalPages,
    });
  } catch {
    return NextResponse.json(
      { error: "AREDL 서버에 연결하지 못했습니다." },
      { status: 502 },
    );
  }
}