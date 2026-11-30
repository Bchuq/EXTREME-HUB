"use client";

import { Search, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import type { AredlLevel } from "@/lib/types";

type LevelsResponse = {
  levels: AredlLevel[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  error?: string;
};

export function LevelExplorer() {
  const [query, setQuery] = useState("");
  const [levels, setLevels] = useState<AredlLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "12",
          q: query,
        });

        const response = await fetch(`/api/levels?${params.toString()}`, {
          signal: controller.signal,
        });

        const payload: unknown = await response.json();

        if (!response.ok) {
          const message =
            typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "string"
              ? payload.error
              : "레벨 목록을 불러오지 못했습니다.";

          throw new Error(message);
        }

        const result = payload as LevelsResponse;

        setLevels(result.levels);
        setTotal(result.total);
        setTotalPages(result.totalPages);
        setPage(result.page);
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, page]);

  const changeQuery = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  return (
    <section className="panel level-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">AREDL 데이터베이스</p>
          <h2>레벨 둘러보기</h2>
        </div>
        <span className="live-dot">실시간 API</span>
      </div>

      <label className="search-box">
        <Search size={18} />
        <input
          value={query}
          onChange={(event) => changeQuery(event.target.value)}
          placeholder="익스트림 데몬 검색..."
        />
      </label>

      {loading ? (
        <div className="empty-state">
          AREDL 레벨을 불러오는 중...
        </div>
      ) : error ? (
        <div className="empty-state error-text">
          {error}
          <p>AREDL API 주소와 서버 로그를 확인해 주세요.</p>
        </div>
      ) : levels.length === 0 ? (
        <div className="empty-state">
          검색 결과가 없습니다. 다른 검색어를 입력해 보세요.
        </div>
      ) : (
        <>
          <div className="level-list">
            {levels.map((level) => (
              <article className="level-row" key={level.id}>
                <div className="rank-chip">
                  {level.position ?? "—"}
                </div>

                <div className="level-info">
                  <strong>{level.name}</strong>
                  <span>
                    {level.publisher
                      ? `${level.publisher} 제작`
                      : "AREDL 레벨"}
                    {level.tags.length
                      ? ` · ${level.tags.slice(0, 3).join(", ")}`
                      : ""}
                  </span>
                </div>

                <a
                  className="icon-link"
                  href="https://aredl.net/"
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${level.name} AREDL 페이지 열기`}
                >
                  <ArrowUpRight size={17} />
                </a>
              </article>
            ))}
          </div>

          <div className="pagination">
            <button
              className="small-button"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft size={16} />
              이전
            </button>

            <span>
              {page} / {totalPages} 페이지
              <small> · 총 {total}개</small>
            </span>

            <button
              className="small-button"
              disabled={page >= totalPages}
              onClick={() =>
                setPage((current) =>
                  Math.min(totalPages, current + 1),
                )
              }
            >
              다음
              <ChevronRight size={16} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}