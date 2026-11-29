"use client";

import { useEffect, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";

type Tab = "levels" | "leaderboard" | "buckets" | "profile";
type Profile = { id: string; gd_nickname: string | null; discord_username: string | null; total_points?: number; clear_count?: number };
type Level = { id: string; name: string; position: number | null; tags: string[] };
type Bucket = {
  id: string;
  title: string;
  is_public: boolean;
  created_at: string;
};

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const tabs: { id: Tab; label: string }[] = [
  { id: "levels", label: "익데 리스트" },
  { id: "leaderboard", label: "유저 리더보드" },
  { id: "buckets", label: "버킷리스트" },
  { id: "profile", label: "프로필" },
];

export default function Home() {
  const [tab, setTab] = useState<Tab>("levels");
  const [userId, setUserId] = useState<string | null>(null);
  const [discordName, setDiscordName] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [nickname, setNickname] = useState("");
  const [levels, setLevels] = useState<Level[]>([]);
  const [levelQuery, setLevelQuery] = useState("");
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [bucketName, setBucketName] = useState("");
  const [leaderboard, setLeaderboard] = useState<Profile[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadUser(user: User | null) {
    setUserId(user?.id ?? null);

    const metadataName =
      user?.user_metadata?.full_name ??
      user?.user_metadata?.name ??
      user?.user_metadata?.user_name ??
      "";

    setDiscordName(metadataName);

    if (!user) {
      setProfile(null);
      setNickname("");
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      setMessage(`프로필 조회 실패: ${error.message}`);
      return;
    }

    if (data) {
      const p = data as Profile;
      setProfile(p);
      setNickname(p.gd_nickname ?? "");
      return;
    }

    const { data: inserted, error: insertError } = await supabase
      .from("profiles")
      .insert({
        id: user.id,
        discord_username: metadataName || null,
      })
      .select("*")
      .single();

    if (insertError) {
      setMessage(`프로필 생성 실패: ${insertError.message}`);
      return;
    }

    if (inserted) {
      setProfile(inserted as Profile);
    }
  }

  async function loadBuckets() {
    if (!userId) {
      setBuckets([]);
      return;
    }

    const { data, error } = await supabase
      .from("bucket_lists")
      .select("id,title,is_public,created_at")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(`버킷 리스트를 불러오지 못했습니다: ${error.message}`);
    } else {
      setBuckets((data ?? []) as Bucket[]);
    }
  }

  async function loadLevels() {
    const response = await fetch("/api/levels");
    const body: unknown = await response.json();
    if (!response.ok) throw new Error("AREDL 레벨을 불러오지 못했습니다.");
    const rows = Array.isArray(body) ? body : [];
    setLevels(rows as Level[]);
  }

  async function loadLeaderboard() {
    const { data, error } = await supabase
      .from("leaderboard_view")
      .select("*")
      .order("points", { ascending: false })
      .limit(100);

    if (error) {
      setMessage(`리더보드를 불러오지 못했습니다: ${error.message}`);
      return;
    }

    setLeaderboard((data ?? []).map((row) => ({
      id: row.user_id,
      gd_nickname: row.gd_nickname,
      discord_username: null,
      total_points: Number(row.points ?? 0),
      clear_count: row.clear_count ?? 0,
    })));
  }

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        setMessage(`로그인 상태 확인 실패: ${error.message}`);
        return;
      }

      await loadUser(session?.user ?? null);
    }

    void initialize();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      // Run outside the authentication callback to avoid lock conflicts.
      setTimeout(() => {
        if (mounted) {
          void loadUser(session?.user ?? null);
        }
      }, 0);
    });

    void loadLevels().catch((error: unknown) => {
      if (mounted) {
        setMessage(
          error instanceof Error ? error.message : "레벨 로딩 오류"
        );
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (tab === "buckets") void loadBuckets();
    if (tab === "leaderboard") void loadLeaderboard();
  }, [tab, userId]);

  const filteredLevels = useMemo(() => {
    const q = levelQuery.trim().toLowerCase();
    return levels.filter(level => !q || level.name.toLowerCase().includes(q) || String(level.position ?? "").includes(q));
  }, [levels, levelQuery]);

  async function login() {
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo: `${window.location.origin}/auth/callback` }
    });
    if (error) setMessage(`Discord 로그인 실패: ${error.message}`);
    setBusy(false);
  }

  async function logout() {
    await supabase.auth.signOut();
    setUserId(null);
    setProfile(null);
    setMessage("로그아웃했습니다.");
  }

  async function saveProfile() {
    if (!userId) return setMessage("먼저 Discord로 로그인해 주세요.");
    if (!nickname.trim()) return setMessage("GD 닉네임을 입력해 주세요.");
    setBusy(true);
    const { data, error } = await supabase.from("profiles").upsert({
      id: userId, gd_nickname: nickname.trim(), discord_username: discordName || null,
      updated_at: new Date().toISOString()
    }).select("*").single();
    if (error) setMessage(`프로필 저장 실패: ${error.message}`);
    else { setProfile(data as Profile); setMessage("GD 닉네임을 저장했습니다."); }
    setBusy(false);
  }

  async function createBucket() {
    if (!userId) {
      return setMessage("먼저 Discord로 로그인해 주세요.");
    }

    if (!bucketName.trim()) {
      return setMessage("버킷 리스트 이름을 입력해 주세요.");
    }

    const { error } = await supabase.from("bucket_lists").insert({
      owner_id: userId,
      title: bucketName.trim(),
      is_public: true,
    });

    if (error) {
      setMessage(`생성 실패: ${error.message}`);
    } else {
      setBucketName("");
      setMessage("버킷 리스트를 만들었습니다.");
      await loadBuckets();
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/">EXTREME HUB</a>
        <nav className="tabs" aria-label="주 메뉴">
          {tabs.map(item => <button key={item.id} className={tab === item.id ? "tab active" : "tab"} onClick={() => { setTab(item.id); setMessage(""); }}>{item.label}</button>)}
        </nav>
        <div className="account">
          {userId ? <><span className="user-label">{profile?.gd_nickname || discordName || "로그인 사용자"}</span><button className="small-button" onClick={logout}>로그아웃</button></> : <button className="primary small-button" onClick={login} disabled={busy}>Discord로 로그인</button>}
        </div>
      </header>

      {message && <div className="notice" role="status">{message}</div>}

      {tab === "levels" && <section>
        <div className="page-heading"><div><p className="eyebrow">AREDL DATABASE</p><h1>익스트림 데몬 리스트</h1><p className="muted">AREDL 레벨을 검색하고 도전할 레벨을 찾아보세요.</p></div></div>
        <input className="search" value={levelQuery} onChange={e => setLevelQuery(e.target.value)} placeholder="레벨 이름 또는 순위 검색..." />
        <div className="level-list">{filteredLevels.map(level => <article className="level-row" key={level.id}><span className="rank">#{level.position ?? "-"}</span><div className="level-info"><strong>{level.name}</strong><span className="muted">{level.tags?.join(" · ") || "태그 없음"}</span></div></article>)}
          {filteredLevels.length === 0 && <p className="empty">표시할 레벨이 없습니다. AREDL API 연결 상태를 확인해 주세요.</p>}
        </div>
      </section>}

      {tab === "leaderboard" && <section><div className="page-heading"><div><p className="eyebrow">RANKING</p><h1>유저 리더보드</h1><p className="muted">등록된 클리어 점수 기준 순위입니다.</p></div></div>
        <div className="table"><div className="table-head"><span>순위</span><span>GD 닉네임</span><span>클리어</span><span>점수</span></div>
          {leaderboard.map((p, i) => <div className="table-row" key={p.id}><span>{i + 1}</span><strong>{p.gd_nickname || p.discord_username || "이름 없음"}</strong><span>{p.clear_count ?? 0}</span><span>{p.total_points ?? 0}</span></div>)}
          {leaderboard.length === 0 && <p className="empty">아직 표시할 유저가 없습니다.</p>}
        </div>
      </section>}

      {tab === "buckets" && <section><div className="page-heading"><div><p className="eyebrow">YOUR COLLECTION</p><h1>버킷리스트</h1><p className="muted">도전하고 싶은 익스트림 데몬을 목록으로 관리하세요.</p></div></div>
        {!userId ? <div className="empty-panel"><h2>로그인이 필요합니다</h2><p>Discord로 로그인하면 나만의 버킷 리스트를 만들 수 있습니다.</p><button className="primary" onClick={login}>Discord로 로그인</button></div> :
        <><div className="create-row"><input value={bucketName} onChange={e => setBucketName(e.target.value)} placeholder="새 버킷 리스트 이름" onKeyDown={e => { if (e.key === "Enter") void createBucket(); }} /><button className="primary" onClick={createBucket}>만들기</button></div>
        <div className="bucket-grid">{buckets.map(bucket => <article className="bucket-card" key={bucket.id}><strong>{bucket.title}</strong><span className="muted">{bucket.is_public ? "공개 목록" : "비공개 목록"}</span></article>)}
        {buckets.length === 0 && <p className="empty">아직 버킷 리스트가 없습니다. 위에서 첫 목록을 만들어 보세요.</p>}</div></>}
      </section>}

      {tab === "profile" && <section><div className="page-heading"><div><p className="eyebrow">PLAYER PROFILE</p><h1>프로필</h1><p className="muted">GD 닉네임을 설정하고 계정을 관리하세요.</p></div></div>
        {!userId ? <div className="empty-panel"><p>프로필을 설정하려면 먼저 로그인해 주세요.</p><button className="primary" onClick={login}>Discord로 로그인</button></div> :
        <div className="profile-card"><div className="avatar">{(discordName || "G").slice(0, 1).toUpperCase()}</div><div><h2>{discordName || "Discord 사용자"}</h2><p className="muted">Discord 계정 연결됨</p></div><label className="field-label" htmlFor="gd-nickname">GD 닉네임</label><input id="gd-nickname" value={nickname} onChange={e => setNickname(e.target.value)} placeholder="Geometry Dash 닉네임" maxLength={32} /><button className="primary" onClick={saveProfile} disabled={busy}>프로필 저장</button><p className="muted tiny">리더보드에 표시할 Geometry Dash 닉네임입니다.</p></div>}
      </section>}
      <footer>EXTREME HUB <span>· Geometry Dash Extreme Demon Community</span></footer>
    </main>
  );
}
