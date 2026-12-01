"use client";
import { Search, ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import type { AredlLevel } from "@/lib/types";

export function LevelExplorer() {
  const [query, setQuery] = useState("");
  const [levels, setLevels] = useState<AredlLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true); setError("");
      try {
        const response = await fetch(`/api/levels?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        const payload: unknown = await response.json();
        if (!response.ok) throw new Error(typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? payload.error : "레벨 목록을 불러오지 못했습니다.");
        if (typeof payload === "object" && payload !== null && "levels" in payload && Array.isArray(payload.levels)) setLevels(payload.levels as AredlLevel[]);
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") setError(err.message);
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);
  return <section className="panel level-panel">
    <div className="section-heading"><div><p className="eyebrow">AREDL 데이터베이스</p><h2>레벨 둘러보기</h2></div><span className="live-dot">실시간 API</span></div>
    <label className="search-box"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="익스트림 데몬 검색..." /></label>
    {loading ? <div className="empty-state">AREDL 레벨을 불러오는 중...</div> : error ? <div className="empty-state error-text">{error}<p>AREDL API 주소와 서버 로그를 확인해 주세요.</p></div> : levels.length === 0 ? <div className="empty-state">검색 결과가 없습니다. 다른 검색어를 입력해 보세요.</div> :
      <div className="level-list">{levels.slice(0, 12).map((level) => <article className="level-row" key={level.id}>
        <div className="rank-chip">{level.position ?? "—"}</div><div className="level-info">
  <strong>
    <button
      type="button"
      className="level-name-click"
      onClick={() => {
        // 여기에 레벨 상세정보 표시 기능 연결
      }}
    >
      {level.name}
    </button>
  </strong>

  <span>
    {level.publisher ? `${level.publisher} 제작` : "AREDL 레벨"}
    {level.tags.length ? ` · ${level.tags.slice(0, 3).join(", ")}` : ""}
  </span>
</div>
        <a className="icon-link" href="https://aredl.net/" target="_blank" rel="noreferrer" aria-label={`${level.name} AREDL 페이지 열기`}><ArrowUpRight size={17} /></a>
      </article>)}</div>}
  </section>;
}
