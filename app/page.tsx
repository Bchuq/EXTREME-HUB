"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import {
  Bell, Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight, CircleUserRound,
  Crown, Flame, Heart, ListChecks, LogIn, LogOut, Menu, Plus, Search, Send,
  RefreshCw, Sparkles, Star, ThumbsDown, ThumbsUp, Trash2, Trophy, UserRound, X
} from "lucide-react";
import { SkillRadar } from "@/components/skill-radar";
import { scoreForAredlPosition } from "@/lib/scoring";
import { calculateSkillProfile } from "@/lib/skills";

type Tab = "levels" | "leaderboard" | "buckets" | "recommendations" | "profile";
type Level = { id: string; name: string; position: number | null; tags: string[]; publisher?: string | null; video?: string | null };
type Profile = {
  id: string; gd_nickname: string | null; discord_username: string | null;
  avatar_url: string | null; description?: string | null;
};
type Bucket = { id: string; owner_id: string; title: string; description: string | null; thumbnail_url?: string | null; is_public: boolean; created_at: string; likes_count?: number };
type BucketItem = { id: string; bucket_list_id: string; level_id: string; level_name: string; aredl_position: number; tags: string[]; is_completed: boolean };
type Clear = { id: string; level_id: string; level_name: string; aredl_position: number; device: string; fps: number | null; cbf: boolean; points: number; video_url: string | null; cleared_at: string; tags?: string[] };
type Notice = { id: string; type: string; title: string; message: string; payload: Record<string, unknown>; is_read: boolean; created_at: string };
type Leader = { user_id: string; gd_nickname: string | null; avatar_url: string | null; points: number; clear_count: number };
type Device = "PC" | "Mobile" | "iPad";
type PublicRecommendation = { id: string; user_id: string; level_id: string; level_name: string; aredl_position: number | null; tags: string[]; created_at: string; recommender_name: string | null };
type VoteSummary = { likes: number; dislikes: number; myVote: number | null };
type VoteRow = { bucket_list_id?: string; recommendation_id?: string; user_id: string; vote: number };
type GuestbookEntry = {
  id: string;
  profile_id: string;
  author_id: string;
  content: string;
  created_at: string;
  author_name: string | null;
};

type RecommendationUser = {
  id: string;
  gd_nickname: string | null;
  discord_username: string | null;
  avatar_url: string | null;
};

const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
const tabs: { id: Tab; label: string; icon: typeof Flame }[] = [
  { id: "levels", label: "익데 리스트", icon: Flame },
  { id: "leaderboard", label: "유저 리더보드", icon: Trophy },
  { id: "buckets", label: "버킷리스트", icon: ListChecks },
  { id: "recommendations", label: "추천 레벨", icon: Star },
  { id: "profile", label: "프로필", icon: UserRound },
];
function safeImage(url: string | null | undefined): boolean {
  if (!url) return false;
  try { const parsed = new URL(url); return parsed.protocol === "https:"; } catch { return false; }
}
function avatarFallback(name: string) { return (name.trim().charAt(0) || "G").toUpperCase(); }

export default function Home() {
  const [tab, setTab] = useState<Tab>("levels");
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [viewedProfileId, setViewedProfileId] = useState<string | null>(null);
  const [viewedProfile, setViewedProfile] = useState<Profile | null>(null);
  const [viewedClears, setViewedClears] = useState<Clear[]>([]);
  const [viewedBuckets, setViewedBuckets] = useState<Bucket[]>([]);
  const [viewedFavorites, setViewedFavorites] = useState<Array<{ level_id: string; level_name: string; aredl_position: number | null }>>([]);
  const [discordName, setDiscordName] = useState("");
  const [levels, setLevels] = useState<Level[]>([]);
  const [levelPage, setLevelPage] = useState(1);
  const [levelTotal, setLevelTotal] = useState(0);
  const LEVELS_PER_PAGE = 12;
  const [query, setQuery] = useState("");
  const [loadingLevels, setLoadingLevels] = useState(true);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedLevel, setSelectedLevel] = useState<Level | null>(null);
  const [clearDevice, setClearDevice] = useState<Device>("PC");
  const [fps, setFps] = useState("360");
  const [cbf, setCbf] = useState(false);
  const [celebration, setCelebration] = useState<{ points: number; rankUp: boolean } | null>(null);
  const [leaderboard, setLeaderboard] = useState<Leader[]>([]);
  const [myClears, setMyClears] = useState<Clear[]>([]);
  const [clearSort, setClearSort] = useState<"points" | "name">("points");
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [publicBuckets, setPublicBuckets] = useState<Bucket[]>([]);
  const [bucketItems, setBucketItems] = useState<Record<string, BucketItem[]>>({});
  const [activeBucket, setActiveBucket] = useState<string | null>(null);
  const [bucketTitle, setBucketTitle] = useState("");
  const [bucketDescription, setBucketDescription] = useState("");
  const [bucketPublic, setBucketPublic] = useState(true);
  const [bucketThumbnailUrl, setBucketThumbnailUrl] = useState("");
  const [editingBucketId, setEditingBucketId] = useState<string | null>(null);
  const [editBucketDescription, setEditBucketDescription] = useState("");
  const [editBucketThumbnailUrl, setEditBucketThumbnailUrl] = useState("");
  const [bucketAddLevel, setBucketAddLevel] = useState<Level | null>(null);
  const [bucketAddTargetId, setBucketAddTargetId] = useState("");
  const [publicRecommendations, setPublicRecommendations] = useState<PublicRecommendation[]>([]);
  const [bucketVotes, setBucketVotes] = useState<Record<string, VoteSummary>>({});
  const [recommendationVotes, setRecommendationVotes] = useState<Record<string, VoteSummary>>({});
  const [showRecommendPicker, setShowRecommendPicker] = useState(false);
  const [recommendQuery, setRecommendQuery] = useState("");
  const [notifications, setNotifications] = useState<Notice[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [profileDescription, setProfileDescription] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [recommendLevel, setRecommendLevel] = useState<Level | null>(null);
  const [guestbook, setGuestbook] = useState<GuestbookEntry[]>([]);
  const [guestbookInput, setGuestbookInput] = useState("");
  const [guestbookLoading, setGuestbookLoading] = useState(false);
  const [pendingRecommendationNotice, setPendingRecommendationNotice] =
  useState<Notice | null>(null);

  const [recommendUserQuery, setRecommendUserQuery] = useState("");
  const [recommendUserResults, setRecommendUserResults] = useState<RecommendationUser[]>([]);
  const [selectedRecommendUser, setSelectedRecommendUser] =
    useState<RecommendationUser | null>(null);
  const [searchingRecommendUsers, setSearchingRecommendUsers] = useState(false);


  const userId = user?.id ?? null;

  const loadProfile = useCallback(async (currentUser: User | null) => {
    setUser(currentUser);
    if (!currentUser) { setProfile(null); setMyClears([]); setBuckets([]); setFavorites([]); return; }
    const metadataName = String(currentUser.user_metadata.full_name ?? currentUser.user_metadata.name ?? currentUser.user_metadata.user_name ?? "");
    setDiscordName(metadataName);
    const { data, error } = await supabase.from("profiles").select("*").eq("id", currentUser.id).maybeSingle();
    if (error) { setMessage(`프로필 조회 실패: ${error.message}`); return; }
    let currentProfile = data as Profile | null;
    if (!currentProfile) {
      const { data: inserted, error: insertError } = await supabase.from("profiles").insert({ id: currentUser.id, discord_username: metadataName || null }).select("*").single();
      if (insertError) { setMessage(`프로필 생성 실패: ${insertError.message}`); return; }
      currentProfile = inserted as Profile;
    }
    setProfile(currentProfile);
    setProfileDescription(currentProfile.description ?? "");
    setAvatarUrl(currentProfile.avatar_url ?? "");
  }, []);

  const loadLevels = useCallback(async () => {
  setLoadingLevels(true);

  try {
    const firstResponse = await fetch("/api/levels?page=1&limit=100", {
      cache: "no-store",
    });

    if (!firstResponse.ok) {
      throw new Error("AREDL 레벨을 불러오지 못했습니다.");
    }

    const firstPayload: unknown = await firstResponse.json();

    if (
      typeof firstPayload !== "object" ||
      firstPayload === null ||
      !("levels" in firstPayload) ||
      !("total" in firstPayload) ||
      !("totalPages" in firstPayload) ||
      !Array.isArray(firstPayload.levels) ||
      typeof firstPayload.total !== "number" ||
      typeof firstPayload.totalPages !== "number"
    ) {
      throw new Error("AREDL 응답 형식이 올바르지 않습니다.");
    }

    const allRows: unknown[] = [...firstPayload.levels];

    // Fetch remaining pages
    for (let page = 2; page <= firstPayload.totalPages; page++) {
      const response = await fetch(
        `/api/levels?page=${page}&limit=100`,
        { cache: "no-store" },
      );

      if (!response.ok) {
        throw new Error(`${page}페이지를 불러오지 못했습니다.`);
      }

      const payload: unknown = await response.json();

      if (
        typeof payload !== "object" ||
        payload === null ||
        !("levels" in payload) ||
        !Array.isArray(payload.levels)
      ) {
        throw new Error(`${page}페이지 응답 형식이 올바르지 않습니다.`);
      }

      allRows.push(...payload.levels);
    }

    const normalized: Level[] = allRows
      .filter(
        (item): item is Record<string, unknown> =>
          typeof item === "object" && item !== null,
      )
      .map((item) => ({
        id: String(item.id ?? ""),
        name: String(item.name ?? "Unknown"),
        position:
          typeof item.position === "number" ? item.position : null,
        tags: Array.isArray(item.tags)
          ? item.tags.filter(
              (tag): tag is string => typeof tag === "string",
            )
          : [],
        publisher:
          typeof item.publisher === "string" ? item.publisher : null,
        video: typeof item.video === "string" ? item.video : null,
      }))
      .filter((level) => level.id && level.name);

    setLevels(normalized);
    setLevelTotal(firstPayload.total);
    setLevelPage(1);
  } catch (error) {
    setMessage(
      error instanceof Error ? error.message : "레벨 로딩 실패",
    );
  } finally {
    setLoadingLevels(false);
  }
}, []);

  const loadClears = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.from("clears").select("*").eq("user_id", userId).order("cleared_at", { ascending: false });
    if (error) { setMessage(`클리어 기록 조회 실패: ${error.message}`); return; }
    setMyClears((data ?? []) as Clear[]);
  }, [userId]);

  const deleteClear = async (clearId: string) => {
    if (!window.confirm("이 클리어 기록을 삭제할까요?")) return;

    setBusy(true);

    try {
      const response = await fetch(
        `/api/clears?id=${encodeURIComponent(clearId)}`,
        { method: "DELETE" },
      );

      const result = await response.json() as { error?: string };

      if (!response.ok) {
        throw new Error(result.error ?? "삭제 실패");
      }

      await loadClears();
      setMessage("클리어 기록을 삭제했습니다.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "삭제 실패");
    } finally {
      setBusy(false);
    }
  };

  const loadPublicBuckets = useCallback(async () => {
    const { data, error } = await supabase.from("bucket_lists").select("*").eq("is_public", true).order("created_at", { ascending: false }).limit(100);
    if (error) { setMessage(`공개 버킷리스트 조회 실패: ${error.message}`); return; }
    const { data: votes, error: votesError } = await supabase.from("eh_bucket_votes").select("bucket_list_id,user_id,vote");
    if (votesError) { setMessage(`버킷리스트 투표 조회 실패: ${votesError.message}`); return; }
    const summaries: Record<string, VoteSummary> = {};
    for (const bucket of (data ?? []) as Bucket[]) summaries[bucket.id] = { likes: 0, dislikes: 0, myVote: null };
    for (const row of (votes ?? []) as VoteRow[]) {
      const id = String(row.bucket_list_id ?? "");
      const summary = summaries[id];
      if (!summary) continue;
      if (row.vote === 1) summary.likes += 1;
      if (row.vote === -1) summary.dislikes += 1;
      if (row.user_id === userId) summary.myVote = row.vote;
    }
    setBucketVotes(summaries);
    setPublicBuckets((data ?? []) as Bucket[]);
  }, [userId]);

  const loadBuckets = useCallback(async () => {
    if (userId) {
      const { data, error } = await supabase.from("bucket_lists").select("*").eq("owner_id", userId).order("created_at", { ascending: false });
      if (error) setMessage(`내 버킷리스트 조회 실패: ${error.message}`);
      else setBuckets((data ?? []) as Bucket[]);
    } else {
      setBuckets([]);
    }
    await loadPublicBuckets();
  }, [userId, loadPublicBuckets]);

  const loadPublicRecommendations = useCallback(async () => {
    const { data, error } = await supabase.from("eh_public_recommendations").select("*").order("created_at", { ascending: false }).limit(50);
    if (error) { setMessage(`공개 추천 레벨 조회 실패: ${error.message}`); return; }
    const recommendations = (data ?? []) as PublicRecommendation[];
    const { data: votes, error: votesError } = await supabase.from("eh_recommendation_votes").select("recommendation_id,user_id,vote");
    if (votesError) { setMessage(`추천 레벨 투표 조회 실패: ${votesError.message}`); return; }
    const summaries: Record<string, VoteSummary> = {};
    for (const item of recommendations) summaries[item.id] = { likes: 0, dislikes: 0, myVote: null };
    for (const row of (votes ?? []) as VoteRow[]) {
      const id = String(row.recommendation_id ?? "");
      const summary = summaries[id];
      if (!summary) continue;
      if (row.vote === 1) summary.likes += 1;
      if (row.vote === -1) summary.dislikes += 1;
      if (row.user_id === userId) summary.myVote = row.vote;
    }
    setRecommendationVotes(summaries);
    setPublicRecommendations(recommendations);
  }, [userId]);

  const loadBucketItems = useCallback(async (bucketId: string) => {
    const { data, error } = await supabase.from("eh_bucket_items").select("*").eq("bucket_list_id", bucketId).order("created_at", { ascending: true });
    if (error) { setMessage(`버킷 레벨 조회 실패: ${error.message}`); return; }
    setBucketItems((previous) => ({ ...previous, [bucketId]: (data ?? []) as BucketItem[] }));
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.from("eh_notifications").select("*").eq("recipient_id", userId).order("created_at", { ascending: false }).limit(50);
    if (error) { setMessage(`알림 조회 실패: ${error.message}`); return; }
    setNotifications((data ?? []) as Notice[]);
  }, [userId]);

  useEffect(() => {
  if (!userId) return;

  const channel = supabase
    .channel(`notifications-${userId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "eh_notifications",
        filter: `recipient_id=eq.${userId}`,
      },
      (payload) => {
        const newNotice = payload.new as Notice;

        setNotifications((previous) => {
          if (previous.some((notice) => notice.id === newNotice.id)) {
            return previous;
          }

          return [newNotice, ...previous].slice(0, 50);
        });
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}, [userId]);

  const loadFavorites = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.from("eh_favorite_levels").select("level_id").eq("user_id", userId);
    if (error) return;
    setFavorites((data ?? []).map((row) => String(row.level_id)));
  }, [userId]);

  const loadLeaderboard = useCallback(async (): Promise<Leader[]> => {
    const { data, error } = await supabase.from("leaderboard_view").select("user_id,gd_nickname,avatar_url,points,clear_count").order("points", { ascending: false }).limit(100);
    if (error) { setMessage(`리더보드 조회 실패: ${error.message}`); return []; }
    const entries = (data ?? []) as Leader[];
    setLeaderboard(entries);
    return entries;
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (active) await loadProfile(session?.user ?? null);
    })();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => { if (active) void loadProfile(session?.user ?? null); }, 0);
    });
    void loadLevels();
    void loadLeaderboard();
    void loadPublicBuckets();
    void loadPublicRecommendations();
    return () => { active = false; subscription.unsubscribe(); };
  }, [loadProfile, loadLevels, loadLeaderboard, loadPublicBuckets, loadPublicRecommendations]);

  useEffect(() => {
    if (!userId) return;
    void Promise.all([loadClears(), loadBuckets(), loadNotifications(), loadFavorites()]);
  }, [userId, loadClears, loadBuckets, loadNotifications, loadFavorites]);

  useEffect(() => {
    if (!viewedProfileId) {
      setViewedProfile(null);
      setViewedClears([]);
      setViewedBuckets([]);
      setViewedFavorites([]);
      return;
    }
    let active = true;
    void (async () => {
      const [profileResult, clearsResult, bucketsResult, favoritesResult] = await Promise.all([
        supabase.from("profiles").select("id,gd_nickname,discord_username,avatar_url,description").eq("id", viewedProfileId).maybeSingle(),
        supabase.from("clears").select("*").eq("user_id", viewedProfileId).order("cleared_at", { ascending: false }),
        supabase.from("bucket_lists").select("*").eq("owner_id", viewedProfileId).eq("is_public", true).order("created_at", { ascending: false }),
        supabase.from("eh_favorite_levels").select("level_id,level_name,aredl_position").eq("user_id", viewedProfileId),
      ]);
      if (!active) return;
      if (profileResult.error) setMessage(`프로필 조회 실패: ${profileResult.error.message}`);
      setViewedProfile(profileResult.data as Profile | null);
      setViewedClears((clearsResult.data ?? []) as Clear[]);
      setViewedBuckets((bucketsResult.data ?? []) as Bucket[]);
      setViewedFavorites((favoritesResult.data ?? []) as Array<{ level_id: string; level_name: string; aredl_position: number | null }>);
    })();
    return () => { active = false; };
  }, [viewedProfileId]);

  useEffect(() => {
    if (activeBucket) void loadBucketItems(activeBucket);
  }, [activeBucket, loadBucketItems]);

  useEffect(() => {
    if (!viewedProfileId) {
      setGuestbook([]);
      return;
    }

    let active = true;

    void (async () => {
      setGuestbookLoading(true);

      const { data, error } = await supabase
        .from("profile_guestbook")
        .select("id,profile_id,author_id,content,created_at")
        .eq("profile_id", viewedProfileId)
        .order("created_at", { ascending: false });

      if (!active) return;

      if (error) {
        setMessage(`방명록 조회 실패: ${error.message}`);
        setGuestbookLoading(false);
        return;
      }

      const entries = data ?? [];
      const authorIds = [...new Set(entries.map((entry) => entry.author_id))];

      const { data: authors, error: authorError } = authorIds.length
        ? await supabase
            .from("profiles")
            .select("id,gd_nickname,discord_username")
            .in("id", authorIds)
        : { data: [], error: null };

      if (!active) return;

      if (authorError) {
        setMessage(`작성자 조회 실패: ${authorError.message}`);
      }

      const authorMap = new Map(
        (authors ?? []).map((author) => [
          author.id,
          author.gd_nickname || author.discord_username || "알 수 없는 사용자",
        ]),
      );

      setGuestbook(
        entries.map((entry) => ({
          ...entry,
          author_name: authorMap.get(entry.author_id) ?? "알 수 없는 사용자",
        })),
      );

      setGuestbookLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [viewedProfileId]);

  const filteredLevels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return levels.filter((level) => !q || level.name.toLowerCase().includes(q) || String(level.position ?? "").includes(q));
  }, [levels, query]);

  const calculatedTotalPages = Math.max(
    1,
    Math.ceil(filteredLevels.length / LEVELS_PER_PAGE),
  );

  const currentLevelPage = Math.min(levelPage, calculatedTotalPages);

  const paginatedLevels = filteredLevels.slice(
    (currentLevelPage - 1) * LEVELS_PER_PAGE,
    currentLevelPage * LEVELS_PER_PAGE,
  );

  const myPoints = myClears.reduce((sum, clear) => sum + Number(clear.points ?? 0), 0);
  const hardest = [...myClears].sort((a, b) => (a.aredl_position || 999999) - (b.aredl_position || 999999))[0];
  const myRank = leaderboard.findIndex((entry) => entry.user_id === userId) + 1;
  const viewingOwnProfile = !viewedProfileId || viewedProfileId === userId;
  const displayProfile = viewingOwnProfile ? profile : viewedProfile;
  const displayClears = viewingOwnProfile ? myClears : viewedClears;
  const sortedDisplayClears = [...displayClears].sort((a, b) => {
    if (clearSort === "points") {
      return Number(b.points) - Number(a.points);
    }

    return a.level_name.localeCompare(b.level_name, "ko");
  });
  const displayBuckets = viewingOwnProfile ? buckets : viewedBuckets;
  const displayFavorites = viewingOwnProfile ? favorites.map((id) => ({ level_id: id, level_name: levels.find((level) => level.id === id)?.name ?? id, aredl_position: levels.find((level) => level.id === id)?.position ?? null })) : viewedFavorites;
  const displayHardest = [...displayClears].sort((a, b) => (a.aredl_position || 999999) - (b.aredl_position || 999999))[0];
  const displayPoints = displayClears.reduce((sum, clear) => sum + Number(clear.points ?? 0), 0);
  const displayRank = leaderboard.findIndex((entry) => entry.user_id === (viewedProfileId ?? userId)) + 1;
  const unreadCount = notifications.filter((notice) => !notice.is_read).length;

  async function login() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: "discord", options: { redirectTo: `${window.location.origin}/auth/callback` } });
    if (error) setMessage(`Discord 로그인 실패: ${error.message}`);
  }
  async function logout() { await supabase.auth.signOut(); setUser(null); setProfile(null); }

  async function saveProfile() {
    if (!userId) return;
    if (profileDescription.length > 20) return setMessage("프로필 소개는 20자 이내로 입력해 주세요.");
    if (avatarUrl && !safeImage(avatarUrl)) return setMessage("프로필 이미지에는 https:// 주소를 입력해 주세요.");
    setBusy(true);
    const { data, error } = await supabase.from("profiles").upsert({
      id: userId, gd_nickname: profile?.gd_nickname ?? null,
      discord_username: discordName || null, description: profileDescription.trim(),
      avatar_url: avatarUrl.trim() || null, updated_at: new Date().toISOString(),
    }).select("*").single();
    if (error) setMessage(`프로필 저장 실패: ${error.message}`);
    else { setProfile(data as Profile); setMessage("프로필을 저장했습니다."); }
    setBusy(false);
  }


  async function registerClear(level: Level) {
    if (!userId) return setMessage("먼저 Discord로 로그인해 주세요.");
    if (!level.position) return setMessage("AREDL 순위를 확인할 수 없는 레벨입니다.");
    if (!cbf && (!Number.isInteger(Number(fps)) || Number(fps) < 1 || Number(fps) > 10000)) return setMessage("FPS는 1~10000 사이의 정수로 입력해 주세요.");
    setBusy(true);
    const previousRank = myRank;
    const response = await fetch("/api/clears", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ levelId: level.id, levelName: level.name, position: level.position, device: clearDevice, fps: cbf ? null : Number(fps), cbf }),
    });
    const payload: unknown = await response.json();
    if (!response.ok) {
      const error = payload as { error?: string };
      setMessage(error.error ?? "클리어 등록에 실패했습니다.");
      setBusy(false);
      return;
    }
    const result = payload as { points: number };
    setSelectedLevel(null);
    const [, refreshedLeaderboard] = await Promise.all([loadClears(), loadLeaderboard()]);
    const nextRankIndex = refreshedLeaderboard.findIndex((entry) => entry.user_id === userId);
    const nextRank = nextRankIndex >= 0 ? nextRankIndex + 1 : 0;
    setCelebration({
  points: result.points,
  rankUp: nextRank > 0 && (previousRank === 0 || nextRank < previousRank),
});

window.setTimeout(() => setCelebration(null), 4200);
    setMessage(`${level.name} 클리어 기록을 등록했습니다!`);
    setBusy(false);
  }

  async function createBucket() {
    if (!userId) return setMessage("로그인이 필요합니다.");
    if (buckets.length >= 3) return setMessage("버킷리스트는 한 사람당 최대 3개까지 만들 수 있습니다.");
    if (!bucketTitle.trim()) return setMessage("버킷리스트 이름을 입력해 주세요.");
    if (bucketDescription.length > 20) return setMessage("버킷리스트 설명은 20자 이내로 입력해 주세요.");
    setBusy(true);
    if (bucketThumbnailUrl && !safeImage(bucketThumbnailUrl)) { setBusy(false); return setMessage("썸네일은 https:// 이미지 URL을 입력해 주세요."); }
    const { data, error } = await supabase.from("bucket_lists").insert({ owner_id: userId, title: bucketTitle.trim(), description: bucketDescription.trim(), thumbnail_url: bucketThumbnailUrl.trim() || null, is_public: bucketPublic }).select("*").single();
    if (error) setMessage(`버킷리스트 생성 실패: ${error.message}`);
    else { setBuckets((previous) => [data as Bucket, ...previous]); setBucketTitle(""); setBucketDescription(""); setBucketThumbnailUrl(""); setActiveBucket((data as Bucket).id); await loadPublicBuckets(); setMessage("버킷리스트를 만들었습니다."); }
    setBusy(false);
  }

  async function addToBucket(bucketId: string, level: Level) {
    const { data: existing, error: checkError } = await supabase.from("eh_bucket_items").select("id").eq("bucket_list_id", bucketId).eq("level_id", level.id).maybeSingle();
    if (checkError) return setMessage(`중복 확인 실패: ${checkError.message}`);
    if (existing) { await loadBucketItems(bucketId); return setMessage("이미 이 버킷리스트에 추가된 레벨입니다."); }
    const { count, error: countError } = await supabase.from("eh_bucket_items").select("id", { count: "exact", head: true }).eq("bucket_list_id", bucketId);
    if (countError) return setMessage(`레벨 개수 확인 실패: ${countError.message}`);
    if ((count ?? 0) >= 30) return setMessage("버킷리스트 하나에는 최대 30개까지 추가할 수 있습니다.");
    const { error } = await supabase.from("eh_bucket_items").insert({ bucket_list_id: bucketId, level_id: level.id, level_name: level.name, aredl_position: level.position ?? 0, tags: level.tags, is_completed: false });
    if (error) {
      if (error.code === "23505") { await loadBucketItems(bucketId); return setMessage("이미 이 버킷리스트에 추가된 레벨입니다."); }
      return setMessage(`레벨 추가 실패: ${error.message}`);
    }
    await loadBucketItems(bucketId);

    if (pendingRecommendationNotice) {
      const { error: noticeError } = await supabase
        .from("eh_notifications")
        .update({ is_read: true })
        .eq("id", pendingRecommendationNotice.id);

      if (noticeError) {
        setMessage(`레벨은 추가했지만 알림 처리에 실패했습니다: ${noticeError.message}`);
      } else {
        await loadNotifications();
        setMessage(`${level.name}을(를) 버킷리스트에 추가했습니다.`);
      }

      setPendingRecommendationNotice(null);
    } else {
      setMessage(`${level.name}을(를) 버킷리스트에 추가했습니다.`);
    }

    setBucketAddLevel(null);
  }

  async function saveBucketEdits() {
    if (!editingBucketId || !userId) return;
    if (editBucketDescription.length > 20) return setMessage("버킷리스트 설명은 20자 이내로 입력해 주세요.");
    if (editBucketThumbnailUrl && !safeImage(editBucketThumbnailUrl)) return setMessage("썸네일은 https:// 이미지 URL을 입력해 주세요.");
    const { data, error } = await supabase.from("bucket_lists").update({ description: editBucketDescription.trim() || null, thumbnail_url: editBucketThumbnailUrl.trim() || null, updated_at: new Date().toISOString() }).eq("id", editingBucketId).eq("owner_id", userId).select("*").single();
    if (error) return setMessage(`버킷리스트 수정 실패: ${error.message}`);
    setBuckets((previous) => previous.map((bucket) => bucket.id === editingBucketId ? data as Bucket : bucket));
    await loadPublicBuckets();
    setEditingBucketId(null);
    setMessage("버킷리스트를 수정했습니다.");
  }

  async function toggleBucketItem(item: BucketItem) {
    const { error } = await supabase.from("eh_bucket_items").update({ is_completed: !item.is_completed }).eq("id", item.id);
    if (error) setMessage(`체크 변경 실패: ${error.message}`);
    else if (activeBucket) await loadBucketItems(activeBucket);
  }

  async function toggleFavorite(level: Level) {
    if (!userId) return setMessage("즐겨찾기는 로그인 후 사용할 수 있습니다.");
    if (favorites.includes(level.id)) {
      const { error } = await supabase.from("eh_favorite_levels").delete().eq("user_id", userId).eq("level_id", level.id);
      if (error) return setMessage(error.message);
      setFavorites((previous) => previous.filter((id) => id !== level.id));
    } else {
      const { error } = await supabase.from("eh_favorite_levels").insert({ user_id: userId, level_id: level.id, level_name: level.name, aredl_position: level.position });
      if (error) return setMessage(error.message);
      setFavorites((previous) => [...previous, level.id]);
    }
  }

  async function voteBucket(bucket: Bucket, vote: 1 | -1) {
    if (!userId) return setMessage("투표하려면 Discord 로그인이 필요합니다.");
    if (bucket.owner_id === userId) return setMessage("본인의 버킷리스트에는 투표할 수 없습니다.");
    const current = bucketVotes[bucket.id]?.myVote ?? null;
    if (current === vote) {
      const { error } = await supabase.from("eh_bucket_votes").delete().eq("bucket_list_id", bucket.id).eq("user_id", userId);
      if (error) return setMessage(`투표 취소 실패: ${error.message}`);
    } else {
      const { error } = await supabase.from("eh_bucket_votes").upsert({ bucket_list_id: bucket.id, user_id: userId, vote }, { onConflict: "bucket_list_id,user_id" });
      if (error) return setMessage(`투표 실패: ${error.message}`);
    }
    await loadPublicBuckets();
  }

  async function voteRecommendation(item: PublicRecommendation, vote: 1 | -1) {
    if (!userId) return setMessage("투표하려면 Discord 로그인이 필요합니다.");
    if (item.user_id === userId) return setMessage("본인의 추천 레벨에는 투표할 수 없습니다.");
    const current = recommendationVotes[item.id]?.myVote ?? null;
    if (current === vote) {
      const { error } = await supabase.from("eh_recommendation_votes").delete().eq("recommendation_id", item.id).eq("user_id", userId);
      if (error) return setMessage(`투표 취소 실패: ${error.message}`);
    } else {
      const { error } = await supabase.from("eh_recommendation_votes").upsert({ recommendation_id: item.id, user_id: userId, vote }, { onConflict: "recommendation_id,user_id" });
      if (error) return setMessage(`투표 실패: ${error.message}`);
    }
    await loadPublicRecommendations();
  }

  async function searchRecommendationUsers() {
  const query = recommendUserQuery.trim();

  if (!userId) {
    return setMessage("Discord 로그인이 필요합니다.");
  }

  if (query.length < 2) {
    return setMessage("검색어를 2글자 이상 입력해 주세요.");
  }

  setSearchingRecommendUsers(true);

  try {
    const [gdResult, discordResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, gd_nickname, discord_username, avatar_url")
        .neq("id", userId)
        .ilike("gd_nickname", `%${query}%`)
        .limit(10),

      supabase
        .from("profiles")
        .select("id, gd_nickname, discord_username, avatar_url")
        .neq("id", userId)
        .ilike("discord_username", `%${query}%`)
        .limit(10),
    ]);

    if (gdResult.error) throw gdResult.error;
    if (discordResult.error) throw discordResult.error;

    const uniqueUsers = new Map<string, RecommendationUser>();

    for (const target of [
      ...(gdResult.data ?? []),
      ...(discordResult.data ?? []),
    ]) {
      uniqueUsers.set(target.id, target);
    }

    setRecommendUserResults(
      Array.from(uniqueUsers.values()).slice(0, 10)
    );

    if (uniqueUsers.size === 0) {
      setMessage("검색 결과가 없습니다.");
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "알 수 없는 오류";

    setMessage(`유저 검색 실패: ${message}`);
  } finally {
    setSearchingRecommendUsers(false);
  }
}

  async function publishRecommendation(level: Level) {
    if (!userId) return setMessage("공개 추천을 등록하려면 Discord 로그인이 필요합니다.");
    const { error } = await supabase.from("eh_public_recommendations").insert({
      user_id: userId,
      level_id: level.id,
      level_name: level.name,
      aredl_position: level.position,
      tags: level.tags,
      recommender_name: profile?.gd_nickname ?? discordName ?? null,
    });
    if (error) return setMessage(`추천 공유 실패: ${error.message}`);
    setRecommendLevel(null);
    await loadPublicRecommendations();
    setMessage(`${level.name}을(를) 모든 사용자에게 추천했습니다.`);
  }

  async function sendPrivateRecommendation(
  level: Level,
  target: RecommendationUser
) {
  if (!userId) {
    return setMessage("Discord 로그인이 필요합니다.");
  }

  if (target.id === userId) {
    return setMessage("자기 자신에게는 추천할 수 없습니다.");
  }

  const senderName =
    profile?.gd_nickname ?? discordName ?? "익명";

  const { error } = await supabase
    .from("eh_notifications")
    .insert({
      recipient_id: target.id,
      sender_id: userId,
      type: "level_recommendation",
      title: "새로운 익데 추천",
      message: `${senderName}님이 ${level.name}을(를) 추천했습니다.`,
      payload: {
        levelId: level.id,
        levelName: level.name,
        position: level.position,
        tags: level.tags,
        recommenderName: senderName,
      },
      is_read: false,
    });

  if (error) {
    return setMessage(`개인 추천 전송 실패: ${error.message}`);
  }

  setRecommendLevel(null);
  setSelectedRecommendUser(null);
  setRecommendUserQuery("");
  setRecommendUserResults([]);

  setMessage(`${target.gd_nickname || target.discord_username || "유저"}님에게 추천을 보냈습니다.`);
}

  async function handleRecommendation(notice: Notice, addToList: boolean) {
    if (!addToList) {
      const { error } = await supabase
        .from("eh_notifications")
        .update({ is_read: true })
        .eq("id", notice.id);

      if (error) return setMessage(`알림 처리 실패: ${error.message}`);

      await loadNotifications();
      return;
    }

    if (!buckets.length) {
      return setMessage("먼저 버킷리스트를 하나 만들어 주세요.");
    }

    const p = notice.payload;

    const level: Level = {
      id: String(p.levelId ?? ""),
      name: String(p.levelName ?? ""),
      position: typeof p.position === "number" ? p.position : null,
      tags: Array.isArray(p.tags)
        ? p.tags.filter((tag): tag is string => typeof tag === "string")
        : [],
    };

    if (!level.id || !level.name) {
      return setMessage("추천 레벨 정보가 올바르지 않습니다.");
    }

    setPendingRecommendationNotice(notice);
    setBucketAddLevel(level);
    setBucketAddTargetId(buckets[0].id);
  }

  async function deleteNotification(id: string) {
    const { error } = await supabase.from("eh_notifications").delete().eq("id", id);
    if (error) setMessage(`알림 삭제 실패: ${error.message}`);
    else setNotifications((previous) => previous.filter((item) => item.id !== id));
  }

  async function markAllRead() {
    if (!userId) return;
    const { error } = await supabase.from("eh_notifications").update({ is_read: true }).eq("recipient_id", userId);
    if (error) setMessage(error.message); else await loadNotifications();
  }

  function LevelMenu({ level }: { level: Level }) {
    return <div className="level-actions">
      <button className="icon-button" title="즐겨찾기" onClick={() => void toggleFavorite(level)}><Heart size={16} fill={favorites.includes(level.id) ? "currentColor" : "none"} /></button>
      <button className="icon-button" title="버킷리스트에 추가" onClick={() => { if (!buckets.length) { setTab("buckets"); setMessage("먼저 버킷리스트를 만들어 주세요."); } else { setBucketAddLevel(level); setBucketAddTargetId(buckets[0]?.id ?? ""); } }}><Bookmark size={16}/></button>
      <button className="icon-button" title="모두에게 익데 추천" onClick={() => { setRecommendLevel(level); setTab("recommendations"); }}><Send size={16}/></button>
      <button className="primary small-button" onClick={() => setSelectedLevel(level)}>클리어 등록</button>
    </div>;
  }

  async function addGuestbookEntry() {
    if (!userId) {
      setMessage("로그인이 필요합니다.");
      return;
    }

    if (!viewedProfileId || viewingOwnProfile) {
      setMessage("다른 사람의 프로필에만 작성할 수 있습니다.");
      return;
    }

    const content = guestbookInput.trim();

    if (!content) {
      setMessage("방명록 내용을 입력해 주세요.");
      return;
    }

    if (content.length > 300) {
      setMessage("방명록은 300자까지 작성할 수 있습니다.");
      return;
    }

    if (guestbook.some((entry) => entry.author_id === userId)) {
      setMessage("이미 이 프로필에 방명록을 작성했습니다.");
      return;
    }

    if (guestbook.length >= 30) {
      setMessage("방명록은 최대 30개까지 작성할 수 있습니다.");
      return;
    }

    setBusy(true);

    const { error } = await supabase
      .from("profile_guestbook")
      .insert({
        profile_id: viewedProfileId,
        author_id: userId,
        content,
      });

    if (error) {
      setMessage(
        error.code === "23505"
          ? "이미 방명록을 작성했습니다."
          : error.message,
      );
    } else {
      setGuestbookInput("");
      setMessage("방명록을 작성했습니다.");

      const { data } = await supabase
        .from("profile_guestbook")
        .select("id,profile_id,author_id,content,created_at")
        .eq("profile_id", viewedProfileId)
        .order("created_at", { ascending: false });

      const entries = data ?? [];
      const authorIds = [...new Set(entries.map((entry) => entry.author_id))];

      const { data: authors } = authorIds.length
        ? await supabase
            .from("profiles")
            .select("id,gd_nickname,discord_username")
            .in("id", authorIds)
        : { data: [] };

      const authorMap = new Map(
        (authors ?? []).map((author) => [
          author.id,
          author.gd_nickname || author.discord_username || "알 수 없는 사용자",
        ]),
      );

      setGuestbook(
        entries.map((entry) => ({
          ...entry,
          author_name: authorMap.get(entry.author_id) ?? "알 수 없는 사용자",
        })),
      );
    }

    setBusy(false);
  }

  async function deleteGuestbookEntry(entryId: string) {
    if (!userId) return;

    const entry = guestbook.find((item) => item.id === entryId);
    if (!entry) return;

    if (
      entry.author_id !== userId &&
      viewedProfileId !== userId
    ) {
      setMessage("삭제 권한이 없습니다.");
      return;
    }

    if (!window.confirm("이 방명록을 삭제할까요?")) return;

    const { error } = await supabase
      .from("profile_guestbook")
      .delete()
      .eq("id", entryId);

    if (error) {
      setMessage(`삭제 실패: ${error.message}`);
      return;
    }

    setGuestbook((prev) => prev.filter((item) => item.id !== entryId));
    setMessage("방명록을 삭제했습니다.");
  }

  return <main className="shell">
    <header className="topbar">
      <a className="brand" href="/">EXTREME<span className="brand-muted">HUB</span></a>
      <nav className="tabs">{tabs.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? "tab active" : "tab"} onClick={() => setTab(id)}><Icon size={15}/>{label}</button>)}</nav>
      <div className="account">
        {userId && (
  <button
    className="icon-button notification-trigger"
    onClick={() => {
      setShowNotifications((value) => !value);
      void loadNotifications();
    }}
    aria-label="알림"
  >
    <Bell size={18} />
    {unreadCount > 0 && <i>{unreadCount}</i>}
  </button>
)}
        {userId ? <><span className="user-label">{profile?.gd_nickname || discordName || "로그인 사용자"}</span><button className="small-button" onClick={logout}><LogOut size={14}/> 로그아웃</button></> : <button className="primary small-button" onClick={login}><LogIn size={14}/> Discord 로그인</button>}
      </div>
    </header>

    {showNotifications && <aside className="notification-popover"><div className="popover-head">
  <strong>알림</strong>

  <button
    className="small-button"
    onClick={() => void loadNotifications()}
  >
    <RefreshCw size={14} />
    새로고침
  </button>

  <button
    className="text-button"
    onClick={() => void markAllRead()}
  >
    모두 읽음
  </button>

  <button
    className="icon-button"
    onClick={() => setShowNotifications(false)}
  >
    <X size={16} />
  </button>
</div>
      {notifications.length === 0 ? <p className="empty">새로운 알림이 없습니다.</p> : notifications.map((notice) => <article className={`notification ${notice.is_read ? "" : "unread"}`} key={notice.id}><div><strong>{notice.title}</strong><p>{notice.message}</p><small>{new Date(notice.created_at).toLocaleString("ko-KR")}</small></div>
        {notice.type === "level_recommendation" && <div className="notification-actions"><button className="primary small-button" onClick={() => void handleRecommendation(notice, true)}>내 버킷에 추가</button><button className="small-button" onClick={() => void handleRecommendation(notice, false)}>무시</button></div>}
        <button className="icon-button" title="알림 삭제" onClick={() => void deleteNotification(notice.id)}><Trash2 size={15}/></button></article>)}
    </aside>}

    <div className={`workspace ${sidebarOpen ? "" : "sidebar-closed"}`}>
      <aside className="rank-sidebar">
        <div className="rank-sidebar-head"><strong>AREDL 순위</strong><button className="icon-button" onClick={() => setSidebarOpen(false)} title="사이드바 닫기"><ChevronLeft size={17}/></button></div>
        {levels.slice(0, 35).map((level) => <button key={level.id} className="rank-side-item" onClick={() => { setTab("levels"); setQuery(level.name); }}><span>#{level.position ?? "—"}</span><strong>{level.name}</strong></button>)}
      </aside>
      <div className="main-content">
        {!sidebarOpen && <button className="sidebar-open" onClick={() => setSidebarOpen(true)}><Menu size={16}/> 순위 목록</button>}
        {message && <div className="notice" role="status">{message}<button className="icon-button" onClick={() => setMessage("")}><X size={14}/></button></div>}

          {tab === "levels" && (
  <section>
    <div className="page-heading">
      <div>
        <p className="eyebrow">AREDL DATABASE</p>
        <h1>익스트림 데몬 리스트</h1>
        <p className="muted">
          레벨을 검색하고 클리어를 등록하거나 친구에게 추천하세요.
        </p>
      </div>

      <div className="heading-actions">
        <span className="muted-pill">
          {filteredLevels.length} LEVELS
        </span>

        <button
          className="small-button"
          onClick={() => void loadLevels()}
          disabled={loadingLevels}
        >
          <RefreshCw size={14} />
          새로고침
        </button>
      </div>
    </div>

    <label className="search-wrap">
      <Search size={18} />

      <input
        className="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setLevelPage(1);
        }}
        placeholder="레벨 이름 또는 순위 검색..."
      />
    </label>

    {loadingLevels ? (
      <div className="empty-panel">
        AREDL 목록을 불러오는 중...
      </div>
    ) : (
      <>
        {filteredLevels.length === 0 ? (
          <div className="empty-panel">
            검색 결과가 없습니다.
          </div>
        ) : (
          <div className="level-list">
            {paginatedLevels.map((level) => (
              <article className="level-row" key={level.id}>
                <span className="rank">
                  #{level.position ?? "—"}
                </span>

                <div className="level-info">
                  <strong>{level.name}</strong>

                  <span className="muted">
                    {level.tags.join(" · ") || "태그 없음"}
                  </span>
                </div>

                <LevelMenu level={level} />
              </article>
            ))}
          </div>
        )}

        {filteredLevels.length > 0 && (
          <div className="pagination">
            <button
              className="small-button"
              disabled={currentLevelPage <= 1}
              onClick={() =>
                setLevelPage((previous) => Math.max(1, previous - 1))
              }
            >
              <ChevronLeft size={16} />
              이전
            </button>

            <span>
              {currentLevelPage} / {calculatedTotalPages} 페이지
              <small> · 총 {filteredLevels.length}개</small>
            </span>

            <button
              className="small-button"
              disabled={currentLevelPage >= calculatedTotalPages}
              onClick={() =>
                setLevelPage((previous) =>
                  Math.min(calculatedTotalPages, previous + 1),
                )
              }
            >
              다음
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </>
    )}
  </section>
)}

        {tab === "leaderboard" && <section><div className="page-heading"><div><p className="eyebrow">RANKING</p><h1>유저 리더보드</h1><p className="muted">중복 레벨은 최고 점수만 반영합니다.</p></div><button className="small-button" onClick={() => void loadLeaderboard()}><RefreshCw size={14}/> 새로고침</button></div>
          <div className="table"><div className="table-head"><span>순위</span><span>플레이어</span><span>클리어</span><span>점수</span></div>{leaderboard.map((entry, index) => <button className={`table-row ${entry.user_id === userId ? "my-row" : ""}`} key={entry.user_id} onClick={() => { setViewedProfileId(entry.user_id); setTab("profile"); }}><span>{index < 3 ? <Crown size={16}/> : index + 1}</span><strong>{entry.gd_nickname ?? "이름 없음"}</strong><span>{entry.clear_count}</span><span>{Number(entry.points).toFixed(2)}</span></button>)}{leaderboard.length === 0 && <p className="empty">아직 클리어 기록이 없습니다.</p>}</div>
        </section>}

        {tab === "buckets" && <section><div className="page-heading"><div><p className="eyebrow">YOUR COLLECTION</p><h1>버킷리스트</h1><p className="muted">한 사람당 최대 3개, 각 목록에 최대 30개 레벨을 담을 수 있습니다.</p></div><div className="heading-actions"><span className="muted-pill">{buckets.length}/3</span><button className="small-button" onClick={() => void loadBuckets()}><RefreshCw size={14}/> 새로고침</button></div></div>
          {userId ? <><div className="panel create-bucket"><h3><Plus size={17}/> 새 버킷리스트</h3><input value={bucketTitle} onChange={(event) => setBucketTitle(event.target.value)} placeholder="버킷리스트 이름" maxLength={40}/><input value={bucketDescription} onChange={(event) => setBucketDescription(event.target.value)} placeholder="간단한 설명 (최대 20자)" maxLength={20}/><input value={bucketThumbnailUrl} onChange={(event) => setBucketThumbnailUrl(event.target.value)} placeholder="썸네일 이미지 URL (선택, HTTPS)"/>{safeImage(bucketThumbnailUrl) && <img className="bucket-preview" src={bucketThumbnailUrl} alt="썸네일 미리보기"/>}<div className="inline-controls"><label><input type="checkbox" checked={bucketPublic} onChange={(event) => setBucketPublic(event.target.checked)}/> 공개</label><button className="primary" onClick={() => void createBucket()} disabled={busy || buckets.length >= 3}>만들기</button></div>{buckets.length >= 3 && <small className="muted">최대 3개를 만들었습니다. 기존 목록을 삭제하면 새로 만들 수 있습니다.</small>}</div>
            <div className="bucket-grid">{buckets.map((bucket) => <article className={`bucket-card ${activeBucket === bucket.id ? "selected" : ""}`} key={bucket.id}><button className="bucket-select" onClick={() => setActiveBucket(bucket.id)}>{safeImage(bucket.thumbnail_url) && <img className="bucket-thumbnail" src={bucket.thumbnail_url ?? ""} alt=""/>}<strong>{bucket.title}</strong><span>{bucket.description || "설명 없음"}</span><small>{bucket.is_public ? "공개" : "비공개"}</small></button><button className="icon-button" onClick={() => void supabase.from("bucket_lists").delete().eq("id", bucket.id).then(({ error }) => { if (error) setMessage(error.message); else { setBuckets((prev) => prev.filter((item) => item.id !== bucket.id)); if (activeBucket === bucket.id) setActiveBucket(null); } })}><Trash2 size={15}/></button></article>)}</div>

          </> : <div className="empty-panel">버킷리스트를 사용하려면 Discord 로그인이 필요합니다.<button className="primary" onClick={login}>로그인</button></div>}
          {activeBucket && <div className="panel bucket-detail"><div className="section-heading"><div><p className="eyebrow">BUCKET ITEMS</p><h2>{buckets.find((item) => item.id === activeBucket)?.title ?? publicBuckets.find((item) => item.id === activeBucket)?.title}</h2></div><span>{(bucketItems[activeBucket] ?? []).length}/30</span></div>{buckets.some((item) => item.id === activeBucket) && <div className="bucket-edit"><div className="inline-controls"><strong>버킷리스트 정보 수정</strong><button className="text-button" onClick={() => { const current = buckets.find((item) => item.id === activeBucket); if (!current) return; setEditingBucketId(editingBucketId === activeBucket ? null : activeBucket); setEditBucketDescription(current.description ?? ""); setEditBucketThumbnailUrl(current.thumbnail_url ?? ""); }}>{editingBucketId === activeBucket ? "닫기" : "수정"}</button></div>{editingBucketId === activeBucket && <><label>설명 (최대 20자)<input maxLength={20} value={editBucketDescription} onChange={(event) => setEditBucketDescription(event.target.value)} placeholder="버킷리스트 설명"/></label><label>썸네일 이미지 URL (HTTPS)<input value={editBucketThumbnailUrl} onChange={(event) => setEditBucketThumbnailUrl(event.target.value)} placeholder="https://example.com/image.jpg"/></label>{safeImage(editBucketThumbnailUrl) && <img className="bucket-preview" src={editBucketThumbnailUrl} alt="썸네일 미리보기"/>}<button className="primary" onClick={() => void saveBucketEdits()}>변경사항 저장</button></>}</div>}<div className="bucket-items">{(bucketItems[activeBucket] ?? []).map((item) => <div className="bucket-item" key={item.id}>{buckets.some((bucket) => bucket.id === activeBucket) ? <><label><input type="checkbox" checked={item.is_completed} onChange={() => void toggleBucketItem(item)}/><span className={item.is_completed ? "completed" : ""}>#{item.aredl_position} {item.level_name}</span></label><button className="icon-button" onClick={() => void supabase.from("eh_bucket_items").delete().eq("id", item.id).then(({ error }) => { if (error) setMessage(error.message); else void loadBucketItems(activeBucket); })}><Trash2 size={14}/></button></> : <span className={item.is_completed ? "completed" : ""}>#{item.aredl_position} {item.level_name}</span>}</div>)}{(bucketItems[activeBucket] ?? []).length === 0 && <p className="empty">익데 리스트에서 레벨을 추가해 주세요.</p>}</div></div>}
          <div className="section-heading public-heading"><div><p className="eyebrow">COMMUNITY</p><h2>공개 버킷리스트</h2></div><div className="heading-actions"><span className="muted-pill">최신 공개 목록</span><button className="small-button" onClick={() => void loadPublicBuckets()}><RefreshCw size={14}/> 새로고침</button></div></div>
          <div className="bucket-grid">{publicBuckets.map((bucket) => <article className="bucket-card" key={bucket.id}><button className="bucket-select" onClick={() => { setActiveBucket(bucket.id); void loadBucketItems(bucket.id); }}>{safeImage(bucket.thumbnail_url) && <img className="bucket-thumbnail" src={bucket.thumbnail_url ?? ""} alt=""/>}<strong>{bucket.title}</strong><span>{bucket.description || "설명 없음"}</span><small>목록 보기</small></button>{userId && bucket.owner_id !== userId && <div className="vote-actions"><button className={`vote-button ${bucketVotes[bucket.id]?.myVote === 1 ? "voted" : ""}`} title="좋아요" onClick={() => void voteBucket(bucket, 1)}><ThumbsUp size={15}/><span>{bucketVotes[bucket.id]?.likes ?? 0}</span></button><button className={`vote-button ${bucketVotes[bucket.id]?.myVote === -1 ? "voted" : ""}`} title="싫어요" onClick={() => void voteBucket(bucket, -1)}><ThumbsDown size={15}/><span>{bucketVotes[bucket.id]?.dislikes ?? 0}</span></button></div>}</article>)}</div>{publicBuckets.length === 0 && <p className="empty">아직 공개된 버킷리스트가 없습니다.</p>}
        </section>}

        {tab === "recommendations" && <section><div className="page-heading"><div><p className="eyebrow">COMMUNITY RECOMMENDATIONS</p><h1>추천 레벨</h1><p className="muted">모두와 공유하고 싶은 익스트림 데몬을 추천해 주세요.</p></div><div className="heading-actions"><button className="primary small-button" onClick={() => { setRecommendQuery(""); setShowRecommendPicker(true); }} disabled={!userId}><Plus size={15}/> 추천할 익데 추가</button><button className="small-button" onClick={() => void loadPublicRecommendations()}><RefreshCw size={14}/> 새로고침</button></div></div>
          {!userId && <div className="notice-inline">추천을 추가하거나 투표하려면 Discord 로그인이 필요합니다. 공개 추천 목록은 누구나 볼 수 있습니다.</div>}
          
{recommendLevel && (
  <div className="panel recommend-compose">
    <div className="section-heading">
      <div>
        <p className="eyebrow">SELECTED LEVEL</p>
        <h2>
          #{recommendLevel.position ?? "—"} {recommendLevel.name}
        </h2>
      </div>

      <button
        className="icon-button"
        onClick={() => {
          setRecommendLevel(null);
          setSelectedRecommendUser(null);
          setRecommendUserQuery("");
          setRecommendUserResults([]);
        }}
      >
        <X size={16} />
      </button>
    </div>

    {/* Public recommendation */}
    <div className="recommend-compose-section">
      <p className="eyebrow">PUBLIC RECOMMENDATION</p>
      <h3>모두에게 추천하기</h3>
      <p className="muted">
        커뮤니티의 모든 사용자에게 이 레벨을 공유합니다.
      </p>

      <button
        className="primary"
        disabled={!userId}
        onClick={() => void publishRecommendation(recommendLevel)}
      >
        <Send size={15} />
        모두에게 추천 공유
      </button>
    </div>

    <div className="divider" />

    {/* Private recommendation */}
    <div className="recommend-compose-section">
      <p className="eyebrow">PRIVATE RECOMMENDATION</p>
      <h3>특정 유저에게 추천하기</h3>
      <p className="muted">
        선택한 유저에게만 알림으로 익데를 추천합니다.
      </p>

      <div className="recommend-user-search">
        <input
          type="text"
          value={recommendUserQuery}
          onChange={(event) => {
            setRecommendUserQuery(event.target.value);
            setSelectedRecommendUser(null);
            setRecommendUserResults([]);
          }}
          placeholder="GD 닉네임 또는 Discord 닉네임"
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void searchRecommendationUsers();
            }
          }}
        />

        <button
          className="small-button"
          disabled={!userId || searchingRecommendUsers}
          onClick={() => void searchRecommendationUsers()}
        >
          <Search size={15} />
          {searchingRecommendUsers ? "검색 중..." : "검색"}
        </button>
      </div>

      {recommendUserResults.length > 0 && (
        <div className="recommend-user-results">
          {recommendUserResults.map((target) => (
            <button
              className={`recommend-user-item ${
                selectedRecommendUser?.id === target.id ? "selected" : ""
              }`}
              key={target.id}
              onClick={() => setSelectedRecommendUser(target)}
            >
              {target.avatar_url ? (
                <img
                  src={target.avatar_url}
                  alt=""
                  className="recommend-user-avatar"
                />
              ) : (
                <div className="recommend-user-avatar-placeholder">
                  <UserRound size={18} />
                </div>
              )}

              <span>
                <strong>
                  {target.gd_nickname || "GD 닉네임 없음"}
                </strong>
                <small>
                  {target.discord_username || "Discord 닉네임 없음"}
                </small>
              </span>

              {selectedRecommendUser?.id === target.id && (
                <Check size={17} />
              )}
            </button>
          ))}
        </div>
      )}

      {selectedRecommendUser && (
        <div className="selected-recommend-user">
          <p>
            <strong>
              {selectedRecommendUser.gd_nickname ||
                selectedRecommendUser.discord_username}
            </strong>
            님에게 추천합니다.
          </p>

          <button
            className="primary"
            disabled={!userId}
            onClick={() =>
              void sendPrivateRecommendation(
                recommendLevel,
                selectedRecommendUser
              )
            }
          >
            <Send size={15} />
            개인 추천 보내기
          </button>
        </div>
      )}
    </div>
  </div>
)}
<div className="section-heading public-heading"><div><p className="eyebrow">COMMUNITY</p><h2>모두의 추천 익데</h2></div><span className="muted-pill">최근 추천순</span></div>
          <div className="recommendation-list">{publicRecommendations.map((item) => <article className="panel recommendation-card" key={item.id}><div><strong>#{item.aredl_position ?? "—"} {item.level_name}</strong><small>{item.recommender_name || "익명"} · {new Date(item.created_at).toLocaleDateString("ko-KR")}</small><div className="tag-row">{item.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div></div><div className="recommendation-actions">{userId && userId !== item.user_id && <div className="vote-actions"><button className={`vote-button ${recommendationVotes[item.id]?.myVote === 1 ? "voted" : ""}`} title="좋아요" onClick={() => void voteRecommendation(item, 1)}><ThumbsUp size={15}/><span>{recommendationVotes[item.id]?.likes ?? 0}</span></button><button className={`vote-button ${recommendationVotes[item.id]?.myVote === -1 ? "voted" : ""}`} title="싫어요" onClick={() => void voteRecommendation(item, -1)}><ThumbsDown size={15}/><span>{recommendationVotes[item.id]?.dislikes ?? 0}</span></button></div>}{userId === item.user_id && <button className="icon-button" title="추천 삭제" onClick={() => void supabase.from("eh_public_recommendations").delete().eq("id", item.id).then(({ error }) => { if (error) setMessage(error.message); else void loadPublicRecommendations(); })}><Trash2 size={15}/></button>}</div></article>)}</div>
          {publicRecommendations.length === 0 && <p className="empty">아직 공유된 추천 레벨이 없습니다.</p>}
        </section>}
        {tab === "profile" && <section><div className="page-heading"><div><p className="eyebrow">PLAYER PROFILE</p><h1>프로필</h1><p className="muted">클리어 기록, 즐겨찾기, 버킷리스트와 실력 분석.</p>{viewedProfileId && <button className="text-button" onClick={() => setViewedProfileId(null)}>내 프로필로 돌아가기</button>}</div></div>
          {!userId ? <div className="empty-panel">프로필을 보려면 로그인해 주세요.<button className="primary" onClick={login}>Discord 로그인</button></div> : viewedProfileId && !viewedProfile ? <div className="empty-panel">프로필을 불러오는 중...</div> : <>
            <div className="profile-card profile-wide"><div className="profile-top">{safeImage(displayProfile?.avatar_url) ? <img className="profile-avatar" src={displayProfile?.avatar_url ?? ""} alt="프로필 이미지"/> : <div className="avatar">{avatarFallback(displayProfile?.gd_nickname ?? discordName)}</div>}<div><h2>{displayProfile?.gd_nickname ?? "GD 닉네임 미설정"}</h2><p className="muted">
  {viewingOwnProfile
    ? displayProfile?.discord_username || discordName || "Discord 계정 연결됨"
    : displayProfile?.discord_username || "Discord 닉네임 미등록"}
</p><p>{displayProfile?.description || "프로필 소개가 없습니다."}</p></div></div>
              {viewingOwnProfile && <div className="profile-edit"><label>GD 닉네임<input value={profile?.gd_nickname ?? ""} maxLength={32} onChange={(event) => setProfile((prev) => prev ? { ...prev, gd_nickname: event.target.value } : prev)}/></label><label>프로필 소개 (최대 20자)<input value={profileDescription} maxLength={20} onChange={(event) => setProfileDescription(event.target.value)}/></label><label>프로필 이미지 URL (HTTPS)<input value={avatarUrl} onChange={(event) => setAvatarUrl(event.target.value)} placeholder="https://example.com/avatar.png"/></label><button className="primary" onClick={() => void saveProfile()} disabled={busy}>프로필 저장</button></div>}
              <div className="stats-grid"><div><span>순위</span><strong>{displayRank > 0 ? `#${displayRank}` : "—"}</strong></div><div><span>점수</span><strong>{displayPoints.toFixed(2)}</strong></div><div><span>클리어</span><strong>{displayClears.length}</strong></div><div><span>하디스트</span><strong>{displayHardest ? `#${displayHardest.aredl_position}` : "—"}</strong><small>{displayHardest?.level_name ?? "기록 없음"}</small></div></div>
            </div>
            <div className="panel guestbook-panel">
  <div className="section-heading">
    <div>
      <p className="eyebrow">PLAYER GUESTBOOK</p>
      <h2>방명록</h2>
    </div>

    <span>{guestbook.length} / 30</span>
  </div>

  {!viewingOwnProfile && (
    <div className="guestbook-form">
      {guestbook.some((entry) => entry.author_id === userId) ? (
        <p className="muted">이미 이 프로필에 방명록을 작성했습니다.</p>
      ) : guestbook.length >= 30 ? (
        <p className="muted">방명록이 가득 찼습니다.</p>
      ) : (
        <>
          <textarea
            value={guestbookInput}
            onChange={(event) => setGuestbookInput(event.target.value)}
            placeholder="이 플레이어에게 메시지를 남겨보세요."
            maxLength={300}
            rows={3}
          />

          <div className="guestbook-form-footer">
            <small>{guestbookInput.length} / 300</small>

            <button
              className="primary"
              disabled={busy || !guestbookInput.trim()}
              onClick={() => void addGuestbookEntry()}
            >
              작성하기
            </button>
          </div>
        </>
      )}
    </div>
  )}

  {guestbookLoading ? (
    <p className="empty">방명록을 불러오는 중...</p>
  ) : guestbook.length === 0 ? (
    <p className="empty">아직 작성된 방명록이 없습니다.</p>
  ) : (
    <div className="guestbook-list">
      {guestbook.map((entry) => (
        <article className="guestbook-entry" key={entry.id}>
          <div className="guestbook-entry-header">
            <strong>{entry.author_name}</strong>

            <div>
              <small>
                {new Date(entry.created_at).toLocaleDateString("ko-KR")}
              </small>

              {(entry.author_id === userId || viewingOwnProfile) && (
                <button
                  className="text-button"
                  onClick={() => void deleteGuestbookEntry(entry.id)}
                >
                  삭제
                </button>
              )}
            </div>
          </div>

          <p>{entry.content}</p>
        </article>
      ))}
    </div>
  )}
</div>
            <div className="profile-grid"><div className="panel"><div className="section-heading"><div><p className="eyebrow">SKILLSET</p><h2>실력 분석</h2></div></div><SkillRadar scores={calculateSkillProfile(displayClears.map((clear) => levels.find((level) => level.id === clear.level_id)?.tags ?? clear.tags ?? []))}/><p className="muted tiny">클리어한 레벨의 AREDL 태그를 종합합니다. 매핑되지 않은 태그는 계산에서 제외됩니다.</p></div>
              <div className="panel"><div className="section-heading"><h2>즐겨찾기 레벨</h2><Heart size={17}/></div>{displayFavorites.map((favorite) => <p className="compact-row" key={favorite.level_id}>#{favorite.aredl_position ?? "—"} {favorite.level_name}</p>)}{displayFavorites.length === 0 && <p className="empty">즐겨찾기한 레벨이 없습니다.</p>}</div></div>
            <div className="panel"><div className="section-heading"><h2>내 버킷리스트</h2><ListChecks size={17}/></div>{displayBuckets.map((bucket) => <p className="compact-row" key={bucket.id}>{bucket.title} <span>{bucket.is_public ? "공개" : "비공개"}</span></p>)}{displayBuckets.length === 0 && <p className="empty">공개된 버킷리스트가 없습니다.</p>}</div>
            <div className="panel">
  <div className="section-heading">
    <h2>클리어 기록</h2>

    <div className="heading-actions">
      <select
        value={clearSort}
        onChange={(event) =>
          setClearSort(event.target.value as "points" | "name")
        }
      >
        <option value="points">점수순</option>
        <option value="name">이름순</option>
      </select>

      <span>{displayClears.length}개</span>
    </div>
  </div>

  {[...displayClears]
    .sort((a, b) => {
      if (clearSort === "points") {
        return Number(b.points) - Number(a.points);
      }

      return a.level_name.localeCompare(b.level_name, "ko");
    })
    .map((clear) => (
      <div className="clear-row" key={clear.id}>
        <div>
          <strong>
            #{clear.aredl_position} {clear.level_name}
          </strong>

          <small>
            {clear.device} · {clear.cbf ? "CBF" : `${clear.fps ?? "?"} FPS`}
            {" · "}
            {new Date(clear.cleared_at).toLocaleDateString("ko-KR")}
          </small>
        </div>

        <span>{Number(clear.points).toFixed(2)} P</span>

        {clear.video_url && (
          <a
            className="small-button"
            href={clear.video_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            영상 보기
          </a>
        )}

        {viewingOwnProfile && (
          <>
            <button
              className="small-button"
              onClick={() => {
                const url = window.prompt(
                  "클리어 영상 URL을 입력하세요. 비워두면 삭제됩니다.",
                  clear.video_url ?? "",
                );

                if (url === null) return;

                void supabase
                  .from("clears")
                  .update({ video_url: url.trim() || null })
                  .eq("id", clear.id)
                  .eq("user_id", userId)
                  .then(({ error }) => {
                    if (error) {
                      setMessage(error.message);
                    } else {
                      setMessage("영상 URL을 저장했습니다.");
                      void loadClears();
                    }
                  });
              }}
            >
              영상 수정
            </button>

            <button
              className="small-button"
              disabled={busy}
              onClick={() => void deleteClear(clear.id)}
            >
              <Trash2 size={14} /> 삭제
            </button>
          </>
        )}
      </div>
    ))}

  {displayClears.length === 0 && (
    <p className="empty">등록된 클리어 기록이 없습니다.</p>
  )}
</div>
          </>}
        </section>}
      </div>
    </div>

    {showRecommendPicker && <div className="modal-backdrop" role="presentation" onClick={() => setShowRecommendPicker(false)}><div className="modal recommend-picker" role="dialog" aria-modal="true" aria-label="추천할 익데 선택" onClick={(event) => event.stopPropagation()}><div className="section-heading"><div><p className="eyebrow">ADD RECOMMENDATION</p><h2>추천할 익데 선택</h2></div><button className="icon-button" onClick={() => setShowRecommendPicker(false)}><X size={18}/></button></div><input className="search" value={recommendQuery} onChange={(event) => setRecommendQuery(event.target.value)} placeholder="레벨 이름 또는 순위 검색"/><div className="recommend-picker-list">{levels.filter((level) => { const q = recommendQuery.trim().toLowerCase(); return !q || level.name.toLowerCase().includes(q) || String(level.position ?? "").includes(q); }).slice(0, 40).map((level) => <button className="friend-row recommend-level-option" key={level.id} onClick={() => { setRecommendLevel(level); setShowRecommendPicker(false); }}><span>#{level.position ?? "—"} {level.name}</span><Plus size={16}/></button>)}</div></div></div>}

    {bucketAddLevel && <div className="modal-backdrop" role="presentation" onClick={() => setBucketAddLevel(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="버킷리스트 선택" onClick={(event) => event.stopPropagation()}><div className="section-heading"><div><p className="eyebrow">ADD TO BUCKET</p><h2>추가할 버킷리스트 선택</h2><p className="muted">#{bucketAddLevel.position ?? "—"} {bucketAddLevel.name}</p></div><button className="icon-button" onClick={() => setBucketAddLevel(null)}><X size={18}/></button></div><select value={bucketAddTargetId} onChange={(event) => setBucketAddTargetId(event.target.value)}>{buckets.map((bucket) => <option key={bucket.id} value={bucket.id}>{bucket.title}</option>)}</select><button className="primary full-button" disabled={!bucketAddTargetId} onClick={() => void addToBucket(bucketAddTargetId, bucketAddLevel)}>선택한 목록에 추가</button></div></div>}

    {selectedLevel && <div className="modal-backdrop" role="presentation" onClick={() => setSelectedLevel(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="클리어 등록" onClick={(event) => event.stopPropagation()}><div className="section-heading"><div><p className="eyebrow">CLEAR SUBMISSION</p><h2>#{selectedLevel.position} {selectedLevel.name}</h2></div><button className="icon-button" onClick={() => setSelectedLevel(null)}><X size={18}/></button></div><label>플레이 기기<select value={clearDevice} onChange={(event) => setClearDevice(event.target.value as Device)}><option value="PC">PC</option><option value="Mobile">모바일</option><option value="iPad">iPad</option></select></label><label className="check-line"><input type="checkbox" checked={cbf} onChange={(event) => setCbf(event.target.checked)}/> CBF 사용</label>{!cbf && <label>FPS<input type="number" min="1" max="10000" value={fps} onChange={(event) => setFps(event.target.value)}/></label>}<p className="muted">예상 획득 점수: <strong>{scoreForAredlPosition(selectedLevel.position ?? 0).toFixed(2)} P</strong></p><button className="primary full-button" disabled={busy} onClick={() => void registerClear(selectedLevel)}><Check size={17}/> 클리어 완료</button></div></div>}

    {celebration && (
  <div
    className="celebration"
    role="status"
    onClick={() => setCelebration(null)}
  >
    <div className="confetti">
      {Array.from({ length: 36 }, (_, index) => (
        <i
          key={index}
          style={{ "--i": index } as React.CSSProperties}
        />
      ))}
    </div>

    <div
      className="celebration-card"
      onClick={(event) => event.stopPropagation()}
    >
      <Sparkles size={36} />

      <p className="eyebrow">CLEAR REGISTERED</p>
      <h2>LEVEL CLEARED!</h2>

      <strong>+{celebration.points.toFixed(2)} P</strong>

      {celebration.rankUp && (
        <p className="rank-up">
          <ChevronUpIcon /> 리더보드 순위 갱신을 확인해 보세요!
        </p>
      )}

      <span>기록이 저장되었습니다.</span>

      <button
        className="small-button"
        onClick={() => setCelebration(null)}
      >
        건너뛰기
      </button>
    </div>
  </div>
)}
    <footer>EXTREME HUB <span>· Geometry Dash Extreme Demon Community</span></footer>
  </main>;
}

function ChevronUpIcon() { return <ChevronRight size={16}/>; }
