"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { createBrowserClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import {
  Bell, Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight,
  Crown, Flame, Heart, ListChecks, LogIn, LogOut, Menu, Plus, Search, Send,
  RefreshCw, Sparkles, Star, ThumbsDown, ThumbsUp, Trash2, Trophy, UserRound, X
} from "lucide-react";
import { SkillRadar } from "@/components/skill-radar";
import { scoreForAredlPosition } from "@/lib/scoring";
import { calculateSkillProfile, calculateGameModeSkillProfile, GAME_MODE_LABELS } from "@/lib/skills";
import { sendNotification } from "@/lib/notifications";

type Tab = "levels" | "leaderboard" | "buckets" | "recommendations" | "profile" | "showcase" | "admin";
type Level = { id: string; name: string; position: number | null; tags: string[]; publisher?: string | null; creator?: string | null; video?: string | null; length?: string | null; verifier?: string | null; gameLevelId?: string | null; showcase?: string | null; difficulty?: string | null; }
type Profile = {
  id: string; gd_nickname: string | null; discord_username: string | null;
  avatar_url: string | null; description?: string | null; profile_color?: string | null;
};
type Bucket = { id: string; owner_id: string; title: string; description: string | null; thumbnail_url?: string | null; is_public: boolean; created_at: string; likes_count?: number };
type BucketItem = { id: string; bucket_list_id: string; level_id: string; level_name: string; aredl_position: number; tags: string[]; is_completed: boolean; sort_order?: number };
type Clear = { id: string; level_id: string; level_name: string; aredl_position: number; device: string; fps: number | null; cbf: boolean; points: number; video_url: string | null; cleared_at: string; tags?: string[] };
type Notice = { id: string; type: string; title: string; message: string; payload: Record<string, unknown>; is_read: boolean; created_at: string };
type RecommendUser = {
  id: string;
  gd_nickname: string | null;
  discord_username: string | null;
  avatar_url: string | null;
};
type Leader = {
  user_id: string;
  gd_nickname: string | null;
  avatar_url: string | null;
  profile_color: string | null;
  points: number;
  clear_count: number;
};
type Device = "PC" | "Mobile" | "iPad";
type ClearSort = "aredl_position" | "name" | "order";
type PublicRecommendation = { id: string; user_id: string; level_id: string; level_name: string; aredl_position: number | null; tags: string[]; created_at: string; recommender_name: string | null };
type VoteSummary = { likes: number; dislikes: number; myVote: number | null };
type VoteRow = { bucket_list_id?: string; recommendation_id?: string; user_id: string; vote: number };
type GuestbookEntry = { id: string; profile_id: string; author_id: string; content: string; created_at: string; author_name?: string | null; author_avatar?: string | null; author_profile_color: string | null; };
type AdminUser = { id: string; gd_nickname: string | null; discord_username: string | null; avatar_url: string | null };
type RecentClear = { id: string; user_id: string; level_name: string; cleared_at: string; player_name?: string; nickname?: string };
type LevelComment = { id: string; level_id: string; user_id: string; content: string; created_at: string; updated_at: string };

const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
const tabs: { id: Tab; label: string; icon: typeof Flame }[] = [
  { id: "levels", label: "익데 리스트", icon: Flame },
  { id: "leaderboard", label: "유저 리더보드", icon: Trophy },
  { id: "buckets", label: "버킷리스트", icon: ListChecks },
  { id: "recommendations", label: "추천 레벨", icon: Star },
  { id: "profile", label: "프로필", icon: UserRound },
  { id: "showcase", label: "쇼케이스", icon: Star },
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
  const [guestbookEntries, setGuestbookEntries] = useState<GuestbookEntry[]>([]);
  const [guestbookDraft, setGuestbookDraft] = useState("");
  const [guestbookBusy, setGuestbookBusy] = useState(false);
  const [discordName, setDiscordName] = useState("");
  const [levels, setLevels] = useState<Level[]>([]);
  const [query, setQuery] = useState("");
  const [levelPage, setLevelPage] = useState(1);
  const levelPageSize = 25;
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
  const [leaderboardSort, setLeaderboardSort] = useState<"points" | "clears">("points");
  const [myClears, setMyClears] = useState<Clear[]>([]);
  const [clearSort, setClearSort] = useState<ClearSort>("aredl_position");
  const [clearSearch, setClearSearch] = useState("");
  const [recommendationSort, setRecommendationSort] = useState<"recent" | "likes" | "dislikes">("recent");
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [publicBuckets, setPublicBuckets] = useState<Bucket[]>([]);
  const [bucketItems, setBucketItems] = useState<Record<string, BucketItem[]>>({});
  const [bucketOwnerNames, setBucketOwnerNames] = useState<Record<string, string>>({});
  const [reorderMode, setReorderMode] = useState(false);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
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
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [profileColor, setProfileColor] = useState("#8b7cff");
  const [levelDetail, setLevelDetail] = useState<Level | null>(null);
  const [levelDetailLoading, setLevelDetailLoading] = useState(false);
  const [levelDetailError, setLevelDetailError] = useState("");
  const [levelComments, setLevelComments] = useState<LevelComment[]>([]);
  const [commentLikes, setCommentLikes] = useState<Record<string, { count: number; liked: boolean }>>({});
  const [commentAuthors, setCommentAuthors] = useState<Record<string, string>>({});
  const [commentDraft, setCommentDraft] = useState("");
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [showAllCreators, setShowAllCreators] = useState(false);
  const [levelCreatorNames, setLevelCreatorNames] = useState<string[]>([]);
  const [bucketPopupOpen, setBucketPopupOpen] = useState(false);
  const [skillLength, setSkillLength] = useState("all");
  const [skillView, setSkillView] = useState<"tags" | "modes">("tags");
  const [mobileLeaderboard, setMobileLeaderboard] = useState(false);
  const [recentClears, setRecentClears] = useState<RecentClear[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminQuery, setAdminQuery] = useState("");
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [adminTarget, setAdminTarget] = useState<AdminUser | null>(null);
  const [adminClears, setAdminClears] = useState<Clear[]>([]);
  const [adminMessageTitle, setAdminMessageTitle] = useState("관리자 메시지");
  const [adminMessageBody, setAdminMessageBody] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);
  const [loadingGuestbook, setLoadingGuestbook] = useState(false);
  const [guestbookExpanded, setGuestbookExpanded] = useState(true);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);
  const [recommendLevel, setRecommendLevel] = useState<Level | null>(null);

  const [recommendUserQuery, setRecommendUserQuery] = useState("");
  const [recommendUsers, setRecommendUsers] = useState<RecommendUser[]>([]);
  const [selectedRecommendUser, setSelectedRecommendUser] =
    useState<RecommendUser | null>(null);
  const [searchingRecommendUsers, setSearchingRecommendUsers] = useState(false);
  const [sendingRecommendation, setSendingRecommendation] = useState(false);

  const anyPopup = !!(
    levelDetail ||
    selectedLevel ||
    bucketAddLevel ||
    showRecommendPicker ||
    showNotifications ||
    bucketPopupOpen ||
    (tab === "buckets" && !!activeBucket) ||
    celebration
  );

  // ESC 키로 팝업 닫기
  useEffect(() => {
    if (!anyPopup) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      if (levelDetail) setLevelDetail(null);
      else if (selectedLevel) setSelectedLevel(null);
      else if (bucketAddLevel) setBucketAddLevel(null);
      else if (showRecommendPicker) setShowRecommendPicker(false);
      else if (showNotifications) setShowNotifications(false);
      else if (bucketPopupOpen) setBucketPopupOpen(false);
      else if (tab === "buckets" && activeBucket) {
        setActiveBucket(null);
      }
      else if (celebration) setCelebration(null);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    anyPopup,
    levelDetail,
    selectedLevel,
    bucketAddLevel,
    showRecommendPicker,
    showNotifications,
    bucketPopupOpen,
    tab,
    activeBucket,
    celebration,
  ]);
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
    setProfileColor(currentProfile.profile_color ?? "#8b7cff");
    setAvatarUrl(currentProfile.avatar_url ?? "");
    setAvatarLoadFailed(false);
  }, []);

  const loadLevels = useCallback(async () => {
    setLoadingLevels(true);
    try {
      const response = await fetch("/api/levels", { cache: "no-store" });
      const payload: unknown = await response.json();
      if (!response.ok) throw new Error("AREDL 레벨을 불러오지 못했습니다.");

      const rows = Array.isArray(payload) ? payload : [];

      setLevels(rows.map((row) => {
        const item = row as Record<string, unknown>;

        return {
          id: String(item.id ?? ""),
          name: String(item.name ?? "Unknown"),
          position: typeof item.position === "number" ? item.position : null,
          tags: Array.isArray(item.tags)
            ? item.tags.filter((tag): tag is string => typeof tag === "string")
            : [],
          publisher: typeof item.publisher === "string" ? item.publisher : null,
          video: typeof item.video === "string" ? item.video : null,
          length: typeof item.length === "string" ? item.length : null,
          verifier: typeof item.verifier === "string" ? item.verifier : null,
          gameLevelId:
            typeof item.gameLevelId === "string"
              ? item.gameLevelId
              : null,
        };
      }).filter((level) => level.id && level.name));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "레벨 로딩 실패");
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
    setLoadingRecommendations(true);
    const { data, error } = await supabase.from("eh_public_recommendations").select("*").order("created_at", { ascending: false }).limit(50);
    if (error) { setMessage(`공개 추천 레벨 조회 실패: ${error.message}`); setLoadingRecommendations(false); return; }
    const recommendations = (data ?? []) as PublicRecommendation[];
    const { data: votes, error: votesError } = await supabase.from("eh_recommendation_votes").select("recommendation_id,user_id,vote");
    if (votesError) { setMessage(`추천 레벨 투표 조회 실패: ${votesError.message}`); setLoadingRecommendations(false); return; }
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
    setLoadingRecommendations(false);
  }, [userId]);

  const loadBucketItems = useCallback(async (bucketId: string) => {
    const { data, error } = await supabase.from("eh_bucket_items").select("*").eq("bucket_list_id", bucketId).order("sort_order", { ascending: true }).order("created_at", { ascending: true });
    if (error) { setMessage(`버킷 레벨 조회 실패: ${error.message}`); return; }
    setBucketItems((previous) => ({ ...previous, [bucketId]: (data ?? []) as BucketItem[] }));
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.from("eh_notifications").select("*").eq("recipient_id", userId).order("created_at", { ascending: false }).limit(50);
    if (error) { setMessage(`알림 조회 실패: ${error.message}`); return; }
    setNotifications((data ?? []) as Notice[]);
  }, [userId]);

  const loadFavorites = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.from("eh_favorite_levels").select("level_id").eq("user_id", userId);
    if (error) return;
    setFavorites((data ?? []).map((row) => String(row.level_id)));
  }, [userId]);

  const loadLeaderboard = useCallback(async (mobile = false): Promise<Leader[]> => {
    const view = mobile ? "leaderboard_mobile_view" : "leaderboard_view";

    const { data, error } = await supabase
      .from(view)
      .select("user_id,gd_nickname,avatar_url,profile_color,points,clear_count")
      .order("points", { ascending: false })
      .limit(100);

    if (error) {
      setMessage(`리더보드 조회 실패: ${error.message}`);
      return [];
    }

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
    void fetch("/api/admin", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  cache: "no-store",
  body: JSON.stringify({
    action: "check_admin",
  }),
})
  .then(async (response) => {
    const payload = await response.json();

    console.log("관리자 bootstrap 응답:", {
      status: response.status,
      payload,
    });

    if (active) {
      setIsAdmin(response.ok && payload.isAdmin === true);
    }
  })
  .catch((error) => {
    console.error("관리자 bootstrap 오류:", error);
    if (active) setIsAdmin(false);
  });
  return () => { active = false; subscription.unsubscribe(); };
  }, [loadProfile, loadLevels, loadLeaderboard, loadPublicBuckets, loadPublicRecommendations]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data, error } = await supabase.from("clears").select("id,level_name,user_id,cleared_at").order("cleared_at", { ascending: false }).limit(10);
      if (!active || error || !data?.length) { if (active && !error) setRecentClears([]); return; }
      const ids = [...new Set(data.map((r) => r.user_id))];
      const { data: profiles } = await supabase.from("profiles").select("id,gd_nickname").in("id", ids);
      if (!active) return;
      const names = new Map((profiles ?? []).map((person) => [person.id, person.gd_nickname || "플레이어"]));
      setRecentClears(data.map((item) => ({
        id: item.id,
        level_name: item.level_name,
        user_id: item.user_id,
        player_name: names.get(item.user_id) ?? "플레이어",
        cleared_at: item.cleared_at,
      })));
    })();
    if (userId) void Promise.all([loadClears(), loadBuckets(), loadNotifications(), loadFavorites()]);
    return () => { active = false; };
  }, [userId, loadClears, loadBuckets, loadNotifications, loadFavorites]);

  useEffect(() => {
    setAvatarLoadFailed(false);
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
        supabase.from("profiles").select("id,gd_nickname,discord_username,avatar_url,description,profile_color").eq("id", viewedProfileId).maybeSingle(),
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
    const allBuckets = [...buckets, ...publicBuckets];
    const uniqueBuckets = Array.from(new Map(allBuckets.map((bucket) => [bucket.id, bucket])).values());
    if (uniqueBuckets.length === 0) return;
    let active = true;
    void (async () => {
      const ids = uniqueBuckets.map((bucket) => bucket.id);
      const owners = Array.from(new Set(uniqueBuckets.map((bucket) => bucket.owner_id)));
      const [itemsResult, profilesResult] = await Promise.all([
        supabase.from("eh_bucket_items").select("*").in("bucket_list_id", ids).order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
        supabase.from("profiles").select("id,gd_nickname").in("id", owners),
      ]);
      if (!active) return;
      if (itemsResult.error) setMessage(`버킷 미리보기 조회 실패: ${itemsResult.error.message}`);
      else {
        const grouped: Record<string, BucketItem[]> = {};
        for (const item of (itemsResult.data ?? []) as BucketItem[]) (grouped[item.bucket_list_id] ??= []).push(item);
        setBucketItems((previous) => ({ ...previous, ...grouped }));
      }
      if (profilesResult.error) setMessage(`버킷 소유자 조회 실패: ${profilesResult.error.message}`);
      else {
        const names: Record<string, string> = {};
        for (const owner of profilesResult.data ?? []) names[String(owner.id)] = String(owner.gd_nickname || "이름 없음");
        setBucketOwnerNames((previous) => ({ ...previous, ...names }));
      }
    })();
    return () => { active = false; };
  }, [buckets, publicBuckets]);

  useEffect(() => {
    if (activeBucket) void loadBucketItems(activeBucket);
  }, [activeBucket, loadBucketItems]);

  const filteredLevels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return levels.filter((level) => !q || level.name.toLowerCase().includes(q) || String(level.position ?? "").includes(q));
  }, [levels, query]);
  const levelTotalPages = Math.max(1, Math.ceil(filteredLevels.length / levelPageSize));
  const visibleLevels = useMemo(
    () => filteredLevels.slice((levelPage - 1) * levelPageSize, levelPage * levelPageSize),
    [filteredLevels, levelPage, levelPageSize],
  );
  useEffect(() => {
    setLevelPage((current) => Math.min(current, levelTotalPages));
  }, [levelTotalPages]);

  const sortedLeaderboard = useMemo(() => [...leaderboard].sort((a, b) => leaderboardSort === "points" ? Number(b.points) - Number(a.points) : Number(b.clear_count) - Number(a.clear_count)), [leaderboard, leaderboardSort]);
  const myPoints = myClears.reduce((sum, clear) => sum + Number(clear.points ?? 0), 0);
  const hardest = [...myClears].sort((a, b) => (a.aredl_position || 999999) - (b.aredl_position || 999999))[0];
  const myRank = leaderboard.findIndex((entry) => entry.user_id === userId) + 1;
  const guestbookProfileId = viewedProfileId ?? userId;
  const loadGuestbook = useCallback(async () => {
    setLoadingGuestbook(true);
    if (!guestbookProfileId) { setGuestbookEntries([]); setLoadingGuestbook(false); return; }
    const { data, error } = await supabase.from("profile_guestbook").select("id,profile_id,author_id,content,created_at").eq("profile_id", guestbookProfileId).order("created_at", { ascending: false }).limit(100);
    if (error) { setMessage(`방명록 조회 실패: ${error.message}`); setLoadingGuestbook(false); return; }
    const rows = (data ?? []) as GuestbookEntry[];
    const authorIds = [...new Set(rows.map((entry) => entry.author_id))];
    const { data: authors, error: authorError } = authorIds.length
      ? await supabase.from("profiles").select("id,gd_nickname,discord_username,avatar_url").in("id", authorIds)
      : { data: [], error: null };
    if (authorError) setMessage(`방명록 작성자 조회 실패: ${authorError.message}`);
    const authorMap = new Map<string, { gd_nickname?: string | null; discord_username?: string | null; avatar_url?: string | null }>();
    for (const author of (authors ?? []) as Array<{ id: string; gd_nickname: string | null; discord_username: string | null; avatar_url: string | null }>) {
      authorMap.set(String(author.id), author);
    }
    setGuestbookEntries(rows.map((entry) => {
      const author = authorMap.get(entry.author_id);
      return { ...entry, author_name: author?.gd_nickname || author?.discord_username || "알 수 없는 사용자", author_avatar: author?.avatar_url ?? null };
    }));
    setLoadingGuestbook(false);
  }, [guestbookProfileId]);

  useEffect(() => { void loadGuestbook(); }, [loadGuestbook]);

  const submitGuestbookEntry = async () => {
    const content = guestbookDraft.trim();

    if (!userId || !guestbookProfileId || !content) return;

    if (content.length > 300) {
      setMessage("방명록은 300자 이내로 작성해 주세요.");
      return;
    }

    setGuestbookBusy(true);

    const { data: existingEntry, error: existingError } = await supabase
      .from("profile_guestbook")
      .select("id")
      .eq("profile_id", guestbookProfileId)
      .eq("author_id", userId)
      .maybeSingle();

    if (existingError) {
      setGuestbookBusy(false);
      setMessage(`기존 방명록 확인 실패: ${existingError.message}`);
      return;
    }

    if (existingEntry) {
      setGuestbookBusy(false);
      setGuestbookDraft("");
      setMessage("이 프로필에는 이미 방명록을 작성했습니다. 한 프로필에는 한 번만 작성할 수 있습니다.");
      return;
    }

    const result = await supabase
      .from("profile_guestbook")
      .insert({
        profile_id: guestbookProfileId,
        author_id: userId,
        content,
      });

    if (result.error) {
      setGuestbookBusy(false);
      setMessage(
        result.error.code === "23505"
          ? "이 프로필에는 이미 방명록을 작성했습니다."
          : `방명록 등록 실패: ${result.error.message}`
      );
      return;
    }

    // 작성자 닉네임 조회
    const { data: authorProfile } = await supabase
      .from("profiles")
      .select("gd_nickname")
      .eq("id", userId)
      .maybeSingle();

    const authorName = authorProfile?.gd_nickname || "익명 사용자";

    const notificationResult = await sendNotification({
      recipientId: guestbookProfileId,
      senderId: userId,
      type: "guestbook",
      title: "새 방명록",
      message: `${authorName}님이 새 방명록을 작성하셨습니다!`,
      payload: {
        profile_id: guestbookProfileId,
        author_id: userId,
      },
    });

    if (!notificationResult.success) {
      console.error(notificationResult.error);
    }

    setGuestbookBusy(false);
    setGuestbookDraft("");
    await loadGuestbook();
  };

  const deleteGuestbookEntry = async (entry: GuestbookEntry) => {
    if (!userId || (entry.author_id !== userId && entry.profile_id !== userId)) return;
    const { error } = await supabase.from("profile_guestbook").delete().eq("id", entry.id);
    if (error) { setMessage(`방명록 삭제 실패: ${error.message}`); return; }
    setGuestbookEntries((current) => current.filter((item) => item.id !== entry.id));
  };

  const deleteClear = async (clear: Clear) => {
    if (!userId || (viewedProfileId && viewedProfileId !== userId)) return;
    const confirmed = window.confirm(`"${clear.level_name}" 클리어 기록을 삭제할까요?`);
    if (!confirmed) return;
    const { error } = await supabase.from("clears").delete().eq("id", clear.id).eq("user_id", userId);
    if (error) {
      setMessage(`클리어 기록 삭제 실패: ${error.message}`);
      return;
    }
    setMyClears((current) => current.filter((item) => item.id !== clear.id));
    await loadLeaderboard();
    setMessage(`${clear.level_name} 클리어 기록을 삭제했습니다.`);
  };

  const viewingOwnProfile = !viewedProfileId || viewedProfileId === userId;
  const displayProfile = viewingOwnProfile ? profile : viewedProfile;
  const displayClears = viewingOwnProfile ? myClears : viewedClears;
  const sortedDisplayClears = useMemo(() => {
    const q = clearSearch.trim().toLowerCase();
    const sorted = displayClears.filter(
  (clear) =>
    !q ||
    clear.level_name.toLowerCase().includes(q) ||
    String(clear.aredl_position).includes(q)
);

if (clearSort === "aredl_position") {
  sorted.sort((a, b) => a.aredl_position - b.aredl_position);
} else if (clearSort === "name") {
  sorted.sort((a, b) => a.level_name.localeCompare(b.level_name, "ko"));
} else {
  sorted.sort(
    (a, b) =>
      new Date(a.cleared_at).getTime() -
      new Date(b.cleared_at).getTime()
  );
}
    return sorted;
  }, [displayClears, clearSort, clearSearch]);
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
      avatar_url: avatarUrl.trim() || null, profile_color: profileColor, updated_at: new Date().toISOString(),
    }).select("*").single();
    if (error) setMessage(`프로필 저장 실패: ${error.message}`);
    else { setProfile(data as Profile); setMessage("프로필을 저장했습니다."); }
    setBusy(false);
  }

  async function searchRecommendUsers() {
    if (!userId) {
      return setMessage("유저 검색을 이용하려면 Discord 로그인이 필요합니다.");
    }

    const query = recommendUserQuery.trim();

    if (!query) {
      return setMessage("검색할 닉네임을 입력해 주세요.");
    }

    setSearchingRecommendUsers(true);
    setRecommendUsers([]);
    setSelectedRecommendUser(null);

    try {
      const pattern = `%${query}%`;

      const [gdResult, discordResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, gd_nickname, discord_username, avatar_url")
          .ilike("gd_nickname", pattern)
          .neq("id", userId)
          .limit(10),

        supabase
          .from("profiles")
          .select("id, gd_nickname, discord_username, avatar_url")
          .ilike("discord_username", pattern)
          .neq("id", userId)
          .limit(10),
      ]);

      if (gdResult.error) throw gdResult.error;
      if (discordResult.error) throw discordResult.error;

      const users = new Map<string, RecommendUser>();

      for (const user of [...(gdResult.data ?? []), ...(discordResult.data ?? [])]) {
        users.set(user.id, user);
      }

      setRecommendUsers(Array.from(users.values()));

      if (users.size === 0) {
        setMessage("검색 결과가 없습니다.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "알 수 없는 오류";
      setMessage(`유저 검색 실패: ${message}`);
    } finally {
      setSearchingRecommendUsers(false);
    }
  }


  async function searchAdminUsers() {
    if (!isAdmin) return;
    setAdminBusy(true);
    const response = await fetch(`/api/admin?q=${encodeURIComponent(adminQuery)}`, { cache: "no-store" });
    const payload = await response.json();
    if (!response.ok) setMessage(payload.error ?? "관리자 유저 검색 실패");
    else setAdminUsers((payload.users ?? []) as AdminUser[]);
    setAdminBusy(false);
  }

  async function loadAdminClears(target: AdminUser) {
    setAdminTarget(target); setAdminBusy(true);
    const response = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "get_clears", userId: target.id }) });
    const payload = await response.json();
    if (!response.ok) setMessage(payload.error ?? "클리어 기록 조회 실패");
    else setAdminClears((payload.clears ?? []) as Clear[]);
    setAdminBusy(false);
  }

  async function adminDeleteClear(clear: Clear) {
    if (!window.confirm(`${clear.level_name} 클리어 기록을 삭제할까요?`)) return;
    const response = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete_clear", clearId: clear.id }) });
    const payload = await response.json();
    if (!response.ok) setMessage(payload.error ?? "삭제 실패");
    else { setAdminClears((items) => items.filter((item) => item.id !== clear.id)); setMessage("클리어 기록을 삭제했습니다."); void loadLeaderboard(mobileLeaderboard); }
  }

  async function adminEditClear(clear: Clear) {
    const positionText = window.prompt("새 AREDL 순위", String(clear.aredl_position));
    if (positionText === null) return;
    const device = window.prompt("기기 (PC / Mobile / iPad)", clear.device);
    if (device === null) return;
    const response = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "update_clear", clearId: clear.id, position: Number(positionText), device }) });
    const payload = await response.json();
    if (!response.ok) setMessage(payload.error ?? "수정 실패");
    else { setAdminClears((items) => items.map((item) => item.id === clear.id ? payload.clear as Clear : item)); setMessage("클리어 기록과 점수를 수정했습니다."); void loadLeaderboard(mobileLeaderboard); }
  }

  async function adminSendMessage() {
    if (!adminTarget || !adminMessageBody.trim()) return;
    setAdminBusy(true);
    const response = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "message", userId: adminTarget.id, title: adminMessageTitle, message: adminMessageBody }) });
    const payload = await response.json();
    if (!response.ok) setMessage(payload.error ?? "메시지 전송 실패");
    else { setAdminMessageBody(""); setMessage(`${adminTarget.gd_nickname || adminTarget.discord_username || "유저"}에게 메시지를 보냈습니다.`); }
    setAdminBusy(false);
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
    setCelebration({ points: result.points, rankUp: nextRank > 0 && (previousRank === 0 || nextRank < previousRank) });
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
    const { error } = await supabase.from("eh_bucket_items").insert({ bucket_list_id: bucketId, level_id: level.id, level_name: level.name, aredl_position: level.position ?? 0, tags: level.tags, is_completed: false, sort_order: count ?? 0 });
    if (error) {
      if (error.code === "23505") { await loadBucketItems(bucketId); return setMessage("이미 이 버킷리스트에 추가된 레벨입니다."); }
      return setMessage(`레벨 추가 실패: ${error.message}`);
    }
    await loadBucketItems(bucketId);
    setMessage(`${level.name}을(를) 버킷리스트에 추가했습니다.`);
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

  function moveBucketItem(sourceId: string, targetId: string) {
    if (!activeBucket || sourceId === targetId) return;
    setBucketItems((previous) => {
      const current = [...(previous[activeBucket] ?? [])];
      const from = current.findIndex((item) => item.id === sourceId);
      const to = current.findIndex((item) => item.id === targetId);
      if (from < 0 || to < 0) return previous;
      const [moved] = current.splice(from, 1);
      current.splice(to, 0, moved);
      return { ...previous, [activeBucket]: current };
    });
  }

  async function saveBucketItemOrder() {
    if (!activeBucket || !userId) return;
    const items = bucketItems[activeBucket] ?? [];
    setSavingOrder(true);
    const results = await Promise.all(items.map((item, index) =>
      supabase.from("eh_bucket_items").update({ sort_order: index }).eq("id", item.id).eq("bucket_list_id", activeBucket)
    ));
    const failed = results.find((result) => result.error);
    if (failed?.error) setMessage(`순서 저장 실패: ${failed.error.message}`);
    else { setReorderMode(false); setMessage("버킷 레벨 순서를 저장했습니다."); await loadBucketItems(activeBucket); }
    setSavingOrder(false);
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

  async function sendDirectRecommendation(
    level: Level,
    recipient: RecommendUser
  ) {
    if (!userId) {
      return setMessage("추천을 보내려면 Discord 로그인이 필요합니다.");
    }

    if (recipient.id === userId) {
      return setMessage("자기 자신에게는 추천할 수 없습니다.");
    }

    setSendingRecommendation(true);

    try {
      const { error } = await supabase.from("eh_notifications").insert({
        recipient_id: recipient.id,
        sender_id: userId,
        type: "level_recommendation",
        title: "새로운 익데 추천",
        message: `${profile?.gd_nickname ?? discordName ?? "사용자"}님이 ${level.name}을(를) 추천했습니다.`,
        payload: {
          levelId: level.id,
          levelName: level.name,
          position: level.position,
          tags: level.tags,
        },
      });

      if (error) throw error;

      setSelectedRecommendUser(null);
      setRecommendUserQuery("");
      setRecommendUsers([]);
      setRecommendLevel(null);

      setMessage(
        `${recipient.gd_nickname ?? recipient.discord_username ?? "사용자"}님에게 추천을 보냈습니다.`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "알 수 없는 오류";
      setMessage(`추천 전송 실패: ${message}`);
    } finally {
      setSendingRecommendation(false);
    }
  }

  async function handleRecommendation(notice: Notice, accept: boolean) {
    if (accept) {
      const firstBucket = buckets[0];
      if (!firstBucket) return setMessage("먼저 버킷리스트를 하나 만들어 주세요.");
      const p = notice.payload;
      const level: Level = { id: String(p.levelId ?? ""), name: String(p.levelName ?? ""), position: typeof p.position === "number" ? p.position : null, tags: Array.isArray(p.tags) ? p.tags.filter((tag): tag is string => typeof tag === "string") : [] };
      if (!level.id || !level.name) return setMessage("추천 레벨 정보가 올바르지 않습니다.");
      await addToBucket(firstBucket.id, level);
    }
    await supabase.from("eh_notifications").update({ is_read: true }).eq("id", notice.id);
    await loadNotifications();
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

  const loadLevelComments = useCallback(async (levelId: string) => {
    setCommentsLoading(true);
    try {
      const { data, error } = await supabase.from("level_comments")
        .select("id,level_id,user_id,content,created_at,updated_at")
        .eq("level_id", levelId).order("created_at", { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as LevelComment[];
      setLevelComments(rows);
      const ids = rows.map((row) => row.id);
      if (!ids.length) { setCommentLikes({}); return; }
      const { data: likes, error: likesError } = await supabase.from("level_comment_likes")
        .select("comment_id,user_id").in("comment_id", ids);
      if (likesError) throw likesError;
      const next: Record<string, { count: number; liked: boolean }> = {};
      for (const id of ids) next[id] = { count: 0, liked: false };
      for (const like of likes ?? []) {
        const item = next[like.comment_id];
        if (item) { item.count += 1; if (like.user_id === user?.id) item.liked = true; }
      }
      setCommentLikes(next);
    } catch (error) {
      setMessage(`댓글을 불러오지 못했습니다: ${error instanceof Error ? error.message : "알 수 없는 오류"}`);
    } finally { setCommentsLoading(false); }
  }, [user?.id]);

  async function submitLevelComment() {
    if (
      !userId ||
      !levelDetail ||
      !levelDetail.gameLevelId ||
      !commentDraft.trim() ||
      commentBusy
    ) return;

    const commentLevelId = levelDetail.gameLevelId;

    const existingComment = levelComments.find(
      (comment) =>
        comment.user_id === userId &&
        comment.level_id === commentLevelId
    );

    if (!editingCommentId && existingComment) {
      setMessage("이미 이 레벨에 댓글을 작성했습니다. 기존 댓글을 수정해 주세요.");
      return;
    }

    setCommentBusy(true);

    try {
      if (editingCommentId) {
        const { error } = await supabase
          .from("level_comments")
          .update({
            content: commentDraft.trim(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingCommentId)
          .eq("user_id", userId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("level_comments")
          .insert({
            level_id: commentLevelId,
            user_id: userId,
            content: commentDraft.trim(),
          });

        if (error) throw error;
      }

      setCommentDraft("");
      setEditingCommentId(null);
      await loadLevelComments(commentLevelId);
    } catch (error) {
      setMessage(`댓글 저장 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}`);
    } finally {
      setCommentBusy(false);
    }
  }

  async function toggleCommentLike(commentId: string) {
    if (!userId) {
      setMessage("좋아요를 누르려면 로그인해 주세요.");
      return;
    }

    const liked = commentLikes[commentId]?.liked ?? false;

    const result = liked
      ? await supabase
          .from("level_comment_likes")
          .delete()
          .eq("comment_id", commentId)
          .eq("user_id", userId)
      : await supabase
          .from("level_comment_likes")
          .insert({ comment_id: commentId, user_id: userId });

    if (result.error) {
      setMessage(`좋아요 처리 실패: ${result.error.message}`);
      return;
    }

    if (levelDetail?.gameLevelId) {
      await loadLevelComments(levelDetail.gameLevelId);
    }
  }

  async function deleteLevelComment(commentId: string) {
    if (!userId || !levelDetail?.gameLevelId) return;

    const { error } = await supabase
      .from("level_comments")
      .delete()
      .eq("id", commentId)
      .eq("user_id", userId);

    if (error) {
      setMessage(`댓글 삭제 실패: ${error.message}`);
      return;
    }

    await loadLevelComments(levelDetail.gameLevelId);
  }

  async function openLevelDetail(level: Level) {
    setLevelDetail(level);
    setLevelDetailLoading(true);
    setLevelDetailError("");

    setLevelComments([]);
    setCommentLikes({});
    setCommentDraft("");
    setEditingCommentId(null);
    try {
      const response = await fetch(`/api/levels/${encodeURIComponent(level.id)}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || `상세정보 조회 실패 (${response.status})`);
      const detail = (payload.level ?? {}) as Record<string, unknown>;
      const creators = Array.isArray(payload.creators) ? payload.creators as Array<Record<string, unknown>> : [];
      const getText = (...values: unknown[]) => {
        for (const value of values) {
          if (typeof value === "string" && value.trim()) return value.trim();
          if (typeof value === "number" && Number.isFinite(value)) return String(value);
        }
        return null;
      };
      const creatorNames = creators.map((item) => {
        const nested = item.user && typeof item.user === "object" ? item.user as Record<string, unknown> : {};
        return getText(item.name, item.username, item.creator_name, item.gd_name, nested.name, nested.username);
      }).filter((value): value is string => !!value);
      const verification = detail.verification && typeof detail.verification === "object"
        ? detail.verification as Record<string, unknown> : {};
      const updated: Level = {
        ...level,
        publisher: getText(detail.publisher_name, detail.publisher, level.publisher),
        creator: creatorNames.join(", ") || getText(detail.creator, detail.creator_name, detail.creators, level.creator),
        verifier: getText(detail.verifier_name, detail.verifier, verification.verifier, level.verifier),
        length: getText(detail.length, detail.level_length, detail.length_category, level.length),
        gameLevelId: getText(detail.level_id, detail.gd_level_id, detail.game_level_id, detail.levelID, level.gameLevelId),
        video: getText(detail.video, detail.video_url, detail.youtube_url, verification.video, verification.video_url, level.video),
        showcase: getText(detail.showcase, detail.showcase_url, detail.verification_video, verification.video, verification.video_url, level.showcase),
        difficulty: getText(detail.difficulty, detail.difficulty_name, level.difficulty),
        tags: Array.isArray(detail.tags) ? detail.tags.map((tag) => typeof tag === "string" ? tag : getText((tag as Record<string, unknown>)?.name, (tag as Record<string, unknown>)?.tag)).filter((tag): tag is string => !!tag) : level.tags,
      };
      setLevelCreatorNames(creatorNames);
      setLevelDetail(updated);
      if (updated.gameLevelId) {
        await loadLevelComments(updated.gameLevelId);
      } else {
        setLevelComments([]);
        setCommentLikes({});
        setCommentsLoading(false);
      }
    } catch (error) {
      setLevelDetailError(error instanceof Error ? error.message : "레벨 상세정보를 불러오지 못했습니다.");
    } finally {
      setLevelDetailLoading(false);
    }
  }

  function LevelMenu({ level }: { level: Level }) {
    return <div className="level-actions">
      <button className="icon-button" title="즐겨찾기" onClick={() => void toggleFavorite(level)}><Heart size={16} fill={favorites.includes(level.id) ? "currentColor" : "none"} /></button>
      <button className="icon-button" title="버킷리스트에 추가" onClick={() => { if (!buckets.length) { setTab("buckets"); setMessage("먼저 버킷리스트를 만들어 주세요."); } else { setBucketAddLevel(level); setBucketAddTargetId(buckets[0]?.id ?? ""); } }}><Bookmark size={16}/></button>
      <button className="icon-button" title="모두에게 익데 추천" onClick={() => { setRecommendLevel(level); setTab("recommendations"); }}><Send size={16}/></button>
      <button className="primary small-button" onClick={() => setSelectedLevel(level)}>클리어 등록</button>
    </div>;
  }

  return <main className="shell">
    <header className="topbar">
      <a className="brand" href="/">EXTREME<span className="brand-muted">HUB</span></a>
      <nav className="tabs">{[...tabs, ...(isAdmin ? [{ id: "admin" as Tab, label: "관리", icon: Crown }] : [])].map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? "tab active" : "tab"} onClick={() => setTab(id)}><Icon size={15}/>{label}</button>)}</nav>
      <div className="account">
        {userId && <button className="icon-button notification-trigger" onClick={() => { setShowNotifications((value) => !value); void loadNotifications(); }} aria-label="알림"><Bell size={18}/>{unreadCount > 0 && <i>{unreadCount}</i>}</button>}
        {userId ? <><span className="user-label">{profile?.gd_nickname || discordName || "로그인 사용자"}</span><button className="small-button" onClick={logout}><LogOut size={14}/> 로그아웃</button></> : <button className="primary small-button" onClick={login}><LogIn size={14}/> Discord 로그인</button>}
      </div>
    </header>
    {recentClears.length > 0 && <div className="recent-clear-strip" aria-label="최근 클리어 기록"><strong>RECENT CLEARS</strong>{recentClears.map((entry) => <span key={entry.id}><b>{entry.player_name || entry.nickname || "플레이어"}</b> · {entry.level_name}</span>)}</div>}

    {showNotifications && <aside className="notification-popover"><div className="popover-head"><strong>알림</strong><button className="text-button" onClick={() => void markAllRead()}>모두 읽음</button><button className="icon-button" onClick={() => setShowNotifications(false)}><X size={16}/></button></div>
      {notifications.length > 20 && <p className="notice-inline">알림이 20개를 넘었습니다. 오래된 알림을 정리하는 것을 권장합니다.</p>}{notifications.length === 0 ? <p className="empty">새로운 알림이 없습니다.</p> : notifications.map((notice) => <article className={`notification ${notice.is_read ? "" : "unread"}`} key={notice.id}><div><strong>{notice.title}</strong><p>{notice.message}</p><small>{new Date(notice.created_at).toLocaleString("ko-KR")}</small></div>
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

        {tab === "levels" && <section>
          <div className="page-heading"><div><p className="eyebrow">AREDL DATABASE</p><h1>익스트림 데몬 리스트</h1><p className="muted">레벨을 검색하고 클리어를 등록하거나 친구에게 추천하세요.</p></div><div className="heading-actions"><span className="muted-pill">{levels.length} LEVELS</span><button className="small-button refresh-button" onClick={() => void loadLevels()} disabled={loadingLevels}><RefreshCw size={14}/> 새로고침</button></div></div>
          <label className="search-wrap"><Search size={18}/><input className="search" value={query} onChange={(event) => { setQuery(event.target.value); setLevelPage(1); }} placeholder="레벨 이름 또는 순위 검색..."/></label>
          {loadingLevels ? <div className="empty-panel loading-state"><RefreshCw className="spin" size={22}/> AREDL 목록을 불러오는 중...</div> : <><div className="level-list">{visibleLevels.map((level) => <article className="level-row" key={level.id}><span className="rank">#{level.position ?? "—"}</span><div className="level-info"><button className="level-detail-link" onClick={() => void openLevelDetail(level)}><strong>{level.name}</strong></button><span className="muted">{level.tags.join(" · ") || "태그 없음"}</span></div><LevelMenu level={level}/></article>)}{filteredLevels.length === 0 && <p className="empty">검색 결과가 없습니다.</p>}</div>{filteredLevels.length > 0 && <div className="pagination-controls"><span>{filteredLevels.length}개 중 {(levelPage - 1) * levelPageSize + 1}–{Math.min(levelPage * levelPageSize, filteredLevels.length)}개</span><div><button className="small-button" onClick={() => setLevelPage((page) => Math.max(1, page - 1))} disabled={levelPage <= 1}><ChevronLeft size={15}/> 이전</button><strong>{levelPage} / {levelTotalPages}</strong><button className="small-button" onClick={() => setLevelPage((page) => Math.min(levelTotalPages, page + 1))} disabled={levelPage >= levelTotalPages}>다음 <ChevronRight size={15}/></button></div></div>}</>}
        </section>}

        {tab === "leaderboard" && (
        <section>
          <div className="page-heading">
            <div>
              <p className="eyebrow">RANKING</p>
              <h1>유저 리더보드</h1>
              <p className="muted">
                전체 점수 또는 모바일 기기로 등록한 클리어 기록만 집계합니다.
              </p>
            </div>

            <button
              className="small-button"
              onClick={() => {
                void loadLeaderboard(mobileLeaderboard);
              }}
            >
              <RefreshCw size={14} /> 새로고침
            </button>
          </div>

          <div className="inline-controls leaderboard-controls">
            <div className="clear-sort-controls leaderboard-mode">
              <button
                className={!mobileLeaderboard ? "active" : ""}
                onClick={() => {
                  setMobileLeaderboard(false);
                  void loadLeaderboard(false);
                }}
              >
                전체
              </button>

              <button
                className={mobileLeaderboard ? "active" : ""}
                onClick={() => {
                  setMobileLeaderboard(true);
                  void loadLeaderboard(true);
                }}
              >
                모바일
              </button>
            </div>

            <div className="clear-sort-controls">
              <button
                className={leaderboardSort === "points" ? "active" : ""}
                onClick={() => setLeaderboardSort("points")}
              >
                점수순
              </button>

              <button
                className={leaderboardSort === "clears" ? "active" : ""}
                onClick={() => setLeaderboardSort("clears")}
              >
                깬 개수순
              </button>
            </div>
          </div>

          <div className="table">
            <div className="table-head">
              <span>순위</span>
              <span>플레이어</span>
              <span>클리어</span>
              <span>점수</span>
            </div>

            {sortedLeaderboard.map((entry, index) => (
              <button
                className={`table-row ${
                  entry.user_id === userId ? "my-row rank-change" : ""
                }`}
                key={entry.user_id}
                onClick={() => {
                  setViewedProfileId(entry.user_id);
                  setTab("profile");
                }}
              >
                <span>
                  {index < 3 ? <Crown size={16} /> : index + 1}
                </span>

                <span className="leaderboard-player">
                  <img
                    className="player-avatar"
                    src={entry.avatar_url || "/default-avatar.png"}
                    alt=""
                  />

                  <strong
  style={{
    color: entry.profile_color || "#ff0000",
    textAlign: "left",
  }}
>
  {entry.gd_nickname || "이름 없음"}
</strong>
                </span>

                <span>{entry.clear_count}</span>

                <span>{Number(entry.points).toFixed(2)}</span>
              </button>
            ))}

            {leaderboard.length === 0 && (
              <p className="empty">아직 클리어 기록이 없습니다.</p>
            )}
          </div>
        </section>
      )}

        {tab === "buckets" && <section><div className="page-heading"><div><p className="eyebrow">YOUR COLLECTION</p><h1>버킷리스트</h1><p className="muted">한 사람당 최대 3개, 각 목록에 최대 30개 레벨을 담을 수 있습니다.</p></div><div className="heading-actions"><span className="muted-pill">{buckets.length}/3</span><button className="small-button" onClick={() => void loadBuckets()}><RefreshCw size={14}/> 새로고침</button></div></div>
          {userId ? <><div className="panel create-bucket"><h3><Plus size={17}/> 새 버킷리스트</h3><input value={bucketTitle} onChange={(event) => setBucketTitle(event.target.value)} placeholder="버킷리스트 이름" maxLength={40}/><input value={bucketDescription} onChange={(event) => setBucketDescription(event.target.value)} placeholder="간단한 설명 (최대 20자)" maxLength={20}/><input value={bucketThumbnailUrl} onChange={(event) => setBucketThumbnailUrl(event.target.value)} placeholder="썸네일 이미지 URL (선택, HTTPS)"/>{safeImage(bucketThumbnailUrl) && <img className="bucket-preview" src={bucketThumbnailUrl} alt="썸네일 미리보기"/>}<div className="inline-controls"><label><input type="checkbox" checked={bucketPublic} onChange={(event) => setBucketPublic(event.target.checked)}/> 공개</label><button className="primary" onClick={() => void createBucket()} disabled={busy || buckets.length >= 3}>만들기</button></div>{buckets.length >= 3 && <small className="muted">최대 3개를 만들었습니다. 기존 목록을 삭제하면 새로 만들 수 있습니다.</small>}</div>
            <div className="bucket-grid">{buckets.map((bucket) => <article className={`bucket-card ${activeBucket === bucket.id ? "selected" : ""}`} key={bucket.id}><button className="bucket-select" onClick={() => setActiveBucket(bucket.id)}>{safeImage(bucket.thumbnail_url) && <img className="bucket-thumbnail" src={bucket.thumbnail_url ?? ""} alt=""/>}<strong>{bucket.title}</strong><span>{bucket.description || "설명 없음"}</span><small>소유자: {bucketOwnerNames[bucket.owner_id] || profile?.gd_nickname || discordName || "나"} · {bucket.is_public ? "공개" : "비공개"}</small><span className="bucket-preview-levels">{(bucketItems[bucket.id] ?? []).slice(0, 2).map((item) => `#${item.aredl_position} ${item.level_name}`).join(" · ") || "등록된 레벨 없음"}</span></button>{bucket.is_public && <div className="vote-actions"><span className="vote-count"><ThumbsUp size={14}/> {bucketVotes[bucket.id]?.likes ?? 0}</span><span className="vote-count"><ThumbsDown size={14}/> {bucketVotes[bucket.id]?.dislikes ?? 0}</span></div>}<button className="icon-button" onClick={() => void supabase.from("bucket_lists").delete().eq("id", bucket.id).then(({ error }) => { if (error) setMessage(error.message); else { setBuckets((prev) => prev.filter((item) => item.id !== bucket.id)); if (activeBucket === bucket.id) setActiveBucket(null); } })}><Trash2 size={15}/></button></article>)}</div>

          </> : <div className="empty-panel">버킷리스트를 사용하려면 Discord 로그인이 필요합니다.<button className="primary" onClick={login}>로그인</button></div>}
          {activeBucket && <div className="panel bucket-detail"><div className="section-heading"><div><p className="eyebrow">BUCKET ITEMS</p><h2>{buckets.find((item) => item.id === activeBucket)?.title ?? publicBuckets.find((item) => item.id === activeBucket)?.title}</h2><p className="muted">소유자: {bucketOwnerNames[(buckets.find((item) => item.id === activeBucket) ?? publicBuckets.find((item) => item.id === activeBucket))?.owner_id ?? ""] ?? "이름 없음"} · {(buckets.find((item) => item.id === activeBucket) ?? publicBuckets.find((item) => item.id === activeBucket))?.description || "설명 없음"}</p></div><div className="bucket-modal-head-actions"><span>{(bucketItems[activeBucket] ?? []).length}/30</span><button className="icon-button" onClick={() => setActiveBucket(null)} aria-label="버킷리스트 닫기"><X size={18}/></button></div></div>{buckets.some((item) => item.id === activeBucket) && <div className="bucket-edit"><div className="inline-controls"><strong>버킷리스트 정보 수정</strong><button className="text-button" onClick={() => { const current = buckets.find((item) => item.id === activeBucket); if (!current) return; setEditingBucketId(editingBucketId === activeBucket ? null : activeBucket); setEditBucketDescription(current.description ?? ""); setEditBucketThumbnailUrl(current.thumbnail_url ?? ""); }}>{editingBucketId === activeBucket ? "닫기" : "수정"}</button></div>{editingBucketId === activeBucket && <><label>설명 (최대 20자)<input maxLength={20} value={editBucketDescription} onChange={(event) => setEditBucketDescription(event.target.value)} placeholder="버킷리스트 설명"/></label><label>썸네일 이미지 URL (HTTPS)<input value={editBucketThumbnailUrl} onChange={(event) => setEditBucketThumbnailUrl(event.target.value)} placeholder="https://example.com/image.jpg"/></label>{safeImage(editBucketThumbnailUrl) && <img className="bucket-preview" src={editBucketThumbnailUrl} alt="썸네일 미리보기"/>}<button className="primary" onClick={() => void saveBucketEdits()}>변경사항 저장</button></>}</div>}{buckets.some((item) => item.id === activeBucket) && <div className="inline-controls reorder-toolbar"><button className="small-button" onClick={() => { setReorderMode((value) => !value); setDraggedItemId(null); }}>{reorderMode ? "순서 변경 취소" : "순서 변경"}</button>{reorderMode && <button className="primary small-button" onClick={() => void saveBucketItemOrder()} disabled={savingOrder}>{savingOrder ? "저장 중..." : "순서 저장"}</button>}</div>}<div className="bucket-items">{!bucketItems[activeBucket] ? <p className="loading-inline">BUCKET ITEMS 불러오는 중...</p> : (bucketItems[activeBucket] ?? []).map((item) => <div className={`bucket-item ${reorderMode ? "draggable-bucket-item" : ""}`} key={item.id} draggable={reorderMode && buckets.some((bucket) => bucket.id === activeBucket)} onDragStart={() => setDraggedItemId(item.id)} onDragOver={(event) => { if (reorderMode) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); if (draggedItemId) moveBucketItem(draggedItemId, item.id); setDraggedItemId(null); }} onDragEnd={() => setDraggedItemId(null)}>{buckets.some((bucket) => bucket.id === activeBucket) ? <><label>{reorderMode && <span className="drag-handle" aria-label="드래그하여 순서 변경">⠿</span>}<input type="checkbox" checked={item.is_completed} onChange={() => void toggleBucketItem(item)} disabled={reorderMode}/><button className={`level-detail-link ${item.is_completed ? "completed" : ""}`} onClick={() => void openLevelDetail({ id: item.level_id, name: item.level_name, position: item.aredl_position, tags: item.tags })}>#{item.aredl_position} {item.level_name}</button></label>{!reorderMode && <button className="icon-button" onClick={() => void supabase.from("eh_bucket_items").delete().eq("id", item.id).then(({ error }) => { if (error) setMessage(error.message); else void loadBucketItems(activeBucket); })}><Trash2 size={14}/></button>}</> : <button className={`level-detail-link ${item.is_completed ? "completed" : ""}`} onClick={() => void openLevelDetail({ id: item.level_id, name: item.level_name, position: item.aredl_position, tags: item.tags })}>#{item.aredl_position} {item.level_name}</button>}</div>)}{(bucketItems[activeBucket] ?? []).length === 0 && <p className="empty">익데 리스트에서 레벨을 추가해 주세요.</p>}</div></div>}
          <div className="section-heading public-heading"><div><p className="eyebrow">COMMUNITY</p><h2>공개 버킷리스트</h2></div><div className="heading-actions"><span className="muted-pill">최신 공개 목록</span><button className="small-button" onClick={() => void loadPublicBuckets()}><RefreshCw size={14}/> 새로고침</button></div></div>
          <div className="bucket-grid">{publicBuckets.map((bucket) => <article className="bucket-card" key={bucket.id}><button className="bucket-select" onClick={() => { setActiveBucket(bucket.id); setBucketPopupOpen(true); void loadBucketItems(bucket.id); }}>{safeImage(bucket.thumbnail_url) && <img className="bucket-thumbnail" src={bucket.thumbnail_url ?? ""} alt=""/>}<strong>{bucket.title}</strong><span>{bucket.description || "설명 없음"}</span><small>소유자: {bucketOwnerNames[bucket.owner_id] || "이름 없음"}</small><span className="bucket-preview-levels">{(bucketItems[bucket.id] ?? []).slice(0, 2).map((item) => `#${item.aredl_position} ${item.level_name}`).join(" · ") || "등록된 레벨 없음"}</span></button>{userId && bucket.owner_id !== userId ? <div className="vote-actions"><button className={`vote-button ${bucketVotes[bucket.id]?.myVote === 1 ? "voted" : ""}`} title="좋아요" onClick={() => void voteBucket(bucket, 1)}><ThumbsUp size={15}/><span>{bucketVotes[bucket.id]?.likes ?? 0}</span></button><button className={`vote-button ${bucketVotes[bucket.id]?.myVote === -1 ? "voted" : ""}`} title="싫어요" onClick={() => void voteBucket(bucket, -1)}><ThumbsDown size={15}/><span>{bucketVotes[bucket.id]?.dislikes ?? 0}</span></button></div> : <div className="vote-actions"><span className="vote-count"><ThumbsUp size={14}/> {bucketVotes[bucket.id]?.likes ?? 0}</span><span className="vote-count"><ThumbsDown size={14}/> {bucketVotes[bucket.id]?.dislikes ?? 0}</span></div>}</article>)}</div>{publicBuckets.length === 0 && <p className="empty">아직 공개된 버킷리스트가 없습니다.</p>}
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
          setRecommendUsers([]);
        }}
      >
        <X size={16} />
      </button>
    </div>

    <button
      className="primary"
      disabled={!userId}
      onClick={() => void publishRecommendation(recommendLevel)}
    >
      모두에게 추천 공유
    </button>

    <div className="divider" />

    <h3>특정 유저에게 추천하기</h3>

    <div className="search-row">
      <input
        className="search"
        value={recommendUserQuery}
        onChange={(event) => setRecommendUserQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            void searchRecommendUsers();
          }
        }}
        placeholder="GD 닉네임 또는 Discord 닉네임 검색"
      />

      <button
        className="primary"
        disabled={searchingRecommendUsers || !recommendUserQuery.trim()}
        onClick={() => void searchRecommendUsers()}
      >
        {searchingRecommendUsers ? "검색 중..." : "검색"}
      </button>
    </div>

    {recommendUsers.length > 0 && (
      <div className="recommend-picker-list">
        {recommendUsers.map((user) => (
          <button
            className="friend-row"
            key={user.id}
            onClick={() => setSelectedRecommendUser(user)}
          >
            <span>
              <strong>{user.gd_nickname || "GD 닉네임 없음"}</strong>
              <small>
                {user.discord_username || "Discord 닉네임 없음"}
              </small>
            </span>

            {selectedRecommendUser?.id === user.id && (
              <span>선택됨</span>
            )}
          </button>
        ))}
      </div>
    )}

    {selectedRecommendUser && (
      <div className="selected-recommend-user">
        <p>
          추천 대상:{" "}
          <strong>
            {selectedRecommendUser.gd_nickname ||
              selectedRecommendUser.discord_username}
          </strong>
        </p>

        <button
          className="primary"
          disabled={sendingRecommendation}
          onClick={() =>
            void sendDirectRecommendation(
              recommendLevel,
              selectedRecommendUser
            )
          }
        >
          {sendingRecommendation ? "전송 중..." : "이 유저에게 추천 보내기"}
        </button>
      </div>
    )}
  </div>
)}<div className="section-heading public-heading"><div><p className="eyebrow">COMMUNITY</p><h2>모두의 추천 익데</h2></div><select className="small-button" value={recommendationSort} onChange={(event) => setRecommendationSort(event.target.value as "recent" | "likes" | "dislikes")}><option value="recent">최근 추천순</option><option value="likes">인기 추천 레벨 (좋아요순)</option><option value="dislikes">최악의 추천 레벨 (싫어요순)</option></select></div>
          <div className="recommendation-list">{loadingRecommendations ? <p className="empty">추천 레벨 불러오는 중...</p> : [...publicRecommendations].sort((a,b) => recommendationSort === "likes" ? (recommendationVotes[b.id]?.likes ?? 0) - (recommendationVotes[a.id]?.likes ?? 0) : recommendationSort === "dislikes" ? (recommendationVotes[b.id]?.dislikes ?? 0) - (recommendationVotes[a.id]?.dislikes ?? 0) : new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map((item) => <article className="panel recommendation-card" key={item.id}><div><button className="level-detail-link" onClick={() => void openLevelDetail({ id: item.level_id, name: item.level_name, position: item.aredl_position, tags: item.tags })}>#{item.aredl_position ?? "—"} {item.level_name}</button><small>{item.recommender_name || "익명"} · {new Date(item.created_at).toLocaleDateString("ko-KR")}</small><div className="tag-row">{item.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div></div><div className="recommendation-actions">{userId && userId !== item.user_id ? <div className="vote-actions"><button className={`vote-button ${recommendationVotes[item.id]?.myVote === 1 ? "voted" : ""}`} title="좋아요" onClick={() => void voteRecommendation(item, 1)}><ThumbsUp size={15}/><span>{recommendationVotes[item.id]?.likes ?? 0}</span></button><button className={`vote-button ${recommendationVotes[item.id]?.myVote === -1 ? "voted" : ""}`} title="싫어요" onClick={() => void voteRecommendation(item, -1)}><ThumbsDown size={15}/><span>{recommendationVotes[item.id]?.dislikes ?? 0}</span></button></div> : <div className="vote-actions"><span className="vote-count"><ThumbsUp size={14}/> {recommendationVotes[item.id]?.likes ?? 0}</span><span className="vote-count"><ThumbsDown size={14}/> {recommendationVotes[item.id]?.dislikes ?? 0}</span></div>}{userId && <button className="icon-button" title="버킷리스트에 추가" onClick={() => { setBucketAddLevel({ id: item.level_id, name: item.level_name, position: item.aredl_position, tags: item.tags }); setBucketAddTargetId(buckets[0]?.id ?? ""); }}><Bookmark size={15}/></button>}{userId === item.user_id && <button className="icon-button" title="추천 삭제" onClick={() => void supabase.from("eh_public_recommendations").delete().eq("id", item.id).then(({ error }) => { if (error) setMessage(error.message); else void loadPublicRecommendations(); })}><Trash2 size={15}/></button>}</div></article>)}{!loadingRecommendations && publicRecommendations.length === 0 && null}</div>
          {publicRecommendations.length === 0 && <p className="empty">아직 공유된 추천 레벨이 없습니다.</p>}
        </section>}
        {tab === "showcase" && <section><div className="page-heading"><div><p className="eyebrow">PLAYER SHOWCASE</p><h1>{displayProfile?.gd_nickname || "플레이어"} 쇼케이스</h1><p className="muted">즐겨찾기한 레벨을 모아 보여주는 공간입니다.</p></div></div><div className="level-list">{displayFavorites.map((favorite) => { const level = levels.find((item) => item.id === favorite.level_id) ?? { id: favorite.level_id, name: favorite.level_name, position: favorite.aredl_position, tags: [] as string[] }; return <article className="level-row" key={favorite.level_id}><span className="rank">#{level.position ?? "—"}</span><div className="level-info"><button className="level-detail-link" onClick={() => void openLevelDetail(level)}>{level.name}</button><span className="muted">{level.tags.join(" · ")}</span></div><LevelMenu level={level}/></article>; })}{displayFavorites.length === 0 && <p className="empty">즐겨찾기한 레벨이 없습니다. 익데 리스트에서 하트를 눌러 추가하세요.</p>}</div></section>}

        {tab === "admin" && isAdmin && <section><div className="page-heading"><div><p className="eyebrow">ADMIN CONSOLE</p><h1>관리자</h1><p className="muted">유저 클리어 기록 관리 및 개별 메시지 전송.</p></div></div><div className="panel admin-panel"><h3>유저 검색</h3><div className="inline-controls"><input value={adminQuery} onChange={(event) => setAdminQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void searchAdminUsers(); }} placeholder="GD 닉네임 또는 Discord 이름"/><button className="primary" disabled={adminBusy || adminQuery.trim().length < 2} onClick={() => void searchAdminUsers()}>검색</button></div><div className="admin-user-list">{adminUsers.map((item) => <button className={`friend-row ${adminTarget?.id === item.id ? "selected" : ""}`} key={item.id} onClick={() => void loadAdminClears(item)}><span><strong>{item.gd_nickname || "이름 없음"}</strong><small>{item.discord_username || item.id}</small></span><ChevronRight size={16}/></button>)}</div></div>{adminTarget && <><div className="panel admin-panel"><div className="section-heading"><div><h3>{adminTarget.gd_nickname || adminTarget.discord_username || "선택 유저"}의 클리어 기록</h3><small className="muted">{adminClears.length}개</small></div><button className="small-button" onClick={() => void loadAdminClears(adminTarget)}>새로고침</button></div>{adminClears.map((clear) => <div className="clear-row" key={clear.id}><div><button className="level-detail-link" onClick={() => void openLevelDetail({ id: clear.level_id, name: clear.level_name, position: clear.aredl_position, tags: clear.tags ?? [] })}><strong>#{clear.aredl_position} {clear.level_name}</strong></button><small>{clear.device} · {Number(clear.points).toFixed(2)} P</small></div><div className="clear-row-actions"><button className="small-button" onClick={() => void adminEditClear(clear)}>수정</button><button className="icon-button danger-button" onClick={() => void adminDeleteClear(clear)} title="삭제"><Trash2 size={15}/></button></div></div>)}</div><div className="panel admin-panel"><h3>선택 유저에게 메시지 보내기</h3><input value={adminMessageTitle} onChange={(event) => setAdminMessageTitle(event.target.value)} maxLength={80} placeholder="제목"/><textarea value={adminMessageBody} onChange={(event) => setAdminMessageBody(event.target.value)} maxLength={1000} placeholder="보낼 메시지 (최대 1000자)"/><button className="primary" onClick={() => void adminSendMessage()} disabled={adminBusy || !adminMessageBody.trim()}><Send size={15}/> 메시지 전송</button></div></>}</section>}

        {tab === "profile" && <section><div className="page-heading"><div><p className="eyebrow">PLAYER PROFILE</p><h1>프로필</h1><p className="muted">클리어 기록, 즐겨찾기, 버킷리스트와 실력 분석.</p>{viewedProfileId && <button className="text-button" onClick={() => setViewedProfileId(null)}>내 프로필로 돌아가기</button>}</div></div>
          {!userId ? <div className="empty-panel">프로필을 보려면 로그인해 주세요.<button className="primary" onClick={login}>Discord 로그인</button></div> : viewedProfileId && !viewedProfile ? <div className="empty-panel">프로필을 불러오는 중...</div> : <>
            <div className="profile-card profile-wide" style={{ borderColor: displayProfile?.profile_color ?? "#8b7cff" }}><div className="profile-top">{safeImage(displayProfile?.avatar_url) && !avatarLoadFailed ? <img className="profile-avatar" src={displayProfile?.avatar_url ?? ""} alt="프로필 이미지" onError={() => setAvatarLoadFailed(true)}/> : <div className="avatar" style={{ color: displayProfile?.profile_color ?? "var(--accent)" }}>{avatarFallback(displayProfile?.gd_nickname ?? discordName)}</div>}<div><h2>{displayProfile?.gd_nickname ?? "GD 닉네임 미설정"}</h2><p className="muted">{displayProfile?.discord_username || discordName || "Discord 계정 연결됨"}</p><p>{displayProfile?.description || "프로필 소개가 없습니다."}</p></div></div>
              {viewingOwnProfile && <div className="profile-edit"><label>GD 닉네임<input value={profile?.gd_nickname ?? ""} maxLength={32} onChange={(event) => setProfile((prev) => prev ? { ...prev, gd_nickname: event.target.value } : prev)}/></label><label>프로필 색상<input type="color" value={profileColor} onChange={(event) => setProfileColor(event.target.value)}/></label><label>프로필 소개 (최대 20자)<input value={profileDescription} maxLength={20} onChange={(event) => setProfileDescription(event.target.value)}/></label><label>프로필 이미지 URL (HTTPS)<input value={avatarUrl} onChange={(event) => setAvatarUrl(event.target.value)} placeholder="https://example.com/avatar.png"/></label><button className="primary" onClick={() => void saveProfile()} disabled={busy}>프로필 저장</button></div>}
<div className="stats-grid"><div><span>순위</span><strong>{displayRank > 0 ? `#${displayRank}` : "—"}</strong></div><div><span>점수</span><strong>{displayPoints.toFixed(2)}</strong></div><div><span>클리어</span><strong>{displayClears.length}</strong></div><div><span>하디스트</span><strong>{displayHardest ? `#${displayHardest.aredl_position}` : "—"}</strong><small>{displayHardest?.level_name ?? "기록 없음"}</small></div></div>
            </div>
            <div className="panel guestbook-panel"><div className="section-heading"><div><p className="eyebrow">PLAYER GUESTBOOK</p><h2>방명록 <span className="guestbook-count">{guestbookEntries.length}</span></h2></div><div className="heading-actions"><button className="small-button" onClick={() => void loadGuestbook()}>새로고침</button><button className="small-button guestbook-toggle" aria-expanded={guestbookExpanded} onClick={() => setGuestbookExpanded((value) => !value)}>{guestbookExpanded ? "접기" : "펼치기"} <ChevronDown size={14} style={{ transform: guestbookExpanded ? "rotate(180deg)" : "none" }}/></button></div></div>
              {guestbookExpanded && <>
              {userId && guestbookProfileId !== userId && (guestbookEntries.some((entry) => entry.author_id === userId)
                ? <p className="notice-inline">이 프로필에는 이미 방명록을 작성했습니다. 한 프로필에는 한 번만 작성할 수 있습니다.</p>
                : <div className="guestbook-compose"><textarea value={guestbookDraft} maxLength={300} onChange={(event) => setGuestbookDraft(event.target.value)} placeholder="이 플레이어에게 방명록을 남겨보세요. (최대 300자)"/><div><small>{guestbookDraft.length}/300</small><button className="primary" onClick={() => void submitGuestbookEntry()} disabled={guestbookBusy || !guestbookDraft.trim()}>{guestbookBusy ? "등록 중..." : "등록"}</button></div></div>)}
              {loadingGuestbook ? (
  <p className="empty">방명록 불러오는 중...</p>
) : guestbookEntries.map((entry) => (
  <article className="guestbook-entry" key={entry.id}>
    <div className="guestbook-entry-main">
      <div className="guestbook-author">
        <img
          className="guestbook-avatar"
          src={entry.author_avatar || "/default-avatar.png"}
          alt=""
        />

        <button
          className="text-button"
          style={{ color: entry.author_profile_color || "inherit" }}
          onClick={() => {
            setViewedProfileId(entry.author_id);
            setTab("profile");
          }}
        >
          {entry.author_name || "알 수 없는 사용자"}
        </button>

        <small>{new Date(entry.created_at).toLocaleString("ko-KR")}</small>
      </div>

      <p>{entry.content}</p>
    </div>

    {userId && (entry.author_id === userId || entry.profile_id === userId) && (
      <button
        className="icon-button"
        title="방명록 삭제"
        onClick={() => void deleteGuestbookEntry(entry)}
      >
        <Trash2 size={15} />
      </button>
    )}
  </article>
))}{!loadingGuestbook && guestbookEntries.length === 0 && <p className="empty">아직 방명록이 없습니다.</p>}
              </>}
            </div>
            <div className="profile-grid"><div className="panel"><div className="section-heading"><div><p className="eyebrow">SKILLSET</p><h2>실력 분석</h2></div></div><div className="skill-filters">
  <div>
    <strong>스킬셋 종류</strong>
    <div className="skill-filter-tabs">
      <button className={skillView === "tags" ? "active" : ""} onClick={() => setSkillView("tags")}>맵태그별</button>
      <button className={skillView === "modes" ? "active" : ""} onClick={() => setSkillView("modes")}>모드별</button>
    </div>
  </div>
  <div>
    <strong>레벨 길이</strong>
    <div className="skill-filter-tabs">
      {["all","XXL","XL","Long","Medium","Short"].map((value) => (
        <button key={value} className={skillLength === value ? "active" : ""} onClick={() => setSkillLength(value)}>
          {value === "all" ? "전체" : value}
        </button>
      ))}
    </div>
  </div>
</div>
{(() => {
  const skillTagSets = displayClears.filter((clear) => {
    const level = levels.find((item) => item.id === clear.level_id);
    const length = (level?.length ?? level?.tags.find((tag) => /^(XXL|XL|Long|Medium|Short)$/i.test(tag)) ?? "").toLowerCase();
    return skillLength === "all" || length === skillLength.toLowerCase();
  }).map((clear) => levels.find((level) => level.id === clear.level_id)?.tags ?? clear.tags ?? []);
  return skillView === "tags"
    ? <SkillRadar scores={calculateSkillProfile(skillTagSets)} />
    : <SkillRadar scores={calculateGameModeSkillProfile(skillTagSets)} labels={GAME_MODE_LABELS} />;
})()}
<p className="muted tiny">
  {skillView === "tags"
    ? "맵에 부여된 AREDL 태그를 기준으로 피지컬·암기·플로우·싱크 등의 능력을 분석합니다."
    : "클리어한 레벨의 태그에서 큐브·비행선·볼·UFO·웨이브·로봇·스파이더·스윙 모드 비중을 분석합니다. 게임모드는 8개 축으로 표시됩니다."}
</p></div>
              <div className="panel"><div className="section-heading"><h2>즐겨찾기 레벨</h2><Heart size={17}/></div>{displayFavorites.map((favorite) => <button className="compact-row bucket-jump" key={favorite.level_id} onClick={() => { const found = levels.find((item) => item.id === favorite.level_id); if (found) void openLevelDetail(found); else void openLevelDetail({ id: favorite.level_id, name: favorite.level_name, position: favorite.aredl_position, tags: [] }); }}>#{favorite.aredl_position ?? "—"} {favorite.level_name}</button>)}{displayFavorites.length === 0 && <p className="empty">즐겨찾기한 레벨이 없습니다.</p>}</div></div>
            <div className="panel"><div className="section-heading"><h2>내 버킷리스트</h2><ListChecks size={17}/></div>{displayBuckets.map((bucket) => <button className="compact-row bucket-jump" key={bucket.id} onClick={() => { setTab("buckets"); setActiveBucket(bucket.id); setBucketPopupOpen(true); void loadBucketItems(bucket.id); }}>{bucket.title} <span>{bucket.is_public ? "공개" : "비공개"}</span></button>)}{displayBuckets.length === 0 && <p className="empty">공개된 버킷리스트가 없습니다.</p>}</div>
            <div className="panel"><div className="section-heading"><div><h2>클리어 기록</h2><span className="muted tiny">{displayClears.length}개</span></div><div className="clear-sort-controls" role="group" aria-label="클리어 기록 정렬"><button type="button" className={clearSort === "aredl_position" ? "active" : ""} onClick={() => setClearSort("aredl_position")}>순위순</button><button type="button" className={clearSort === "name" ? "active" : ""} onClick={() => setClearSort("name")}>이름순</button><button type="button" className={clearSort === "order" ? "active" : ""} onClick={() => setClearSort("order")}>깬 순서순</button></div></div><input className="search" value={clearSearch} onChange={(event) => setClearSearch(event.target.value)} placeholder="클리어 레벨 이름 또는 순위 검색..."/>{sortedDisplayClears.map((clear) => <div className="clear-row" key={clear.id}><div><button className="level-detail-link" onClick={() => void openLevelDetail({ id: clear.level_id, name: clear.level_name, position: clear.aredl_position, tags: clear.tags ?? [] })}>#{clear.aredl_position} {clear.level_name}</button><small>{clear.device} · {clear.cbf ? "CBF" : `${clear.fps ?? "?"} FPS`} · {new Date(clear.cleared_at).toLocaleDateString("ko-KR")}</small></div><span>{Number(clear.points).toFixed(2)} P</span>{viewingOwnProfile && <div className="clear-row-actions"><button className="small-button" onClick={() => { const url = window.prompt("클리어 영상 URL", clear.video_url ?? ""); if (url === null) return; void supabase.from("clears").update({ video_url: url.trim() || null }).eq("id", clear.id).then(({ error }) => setMessage(error ? error.message : "영상 URL을 저장했습니다.")); }}>영상 추가</button><button className="icon-button danger-button" title="클리어 기록 삭제" aria-label={`${clear.level_name} 기록 삭제`} onClick={() => void deleteClear(clear)}><Trash2 size={15}/></button></div>}</div>)}</div>
          </>}
        </section>}
      </div>
    </div>

    {showRecommendPicker && <div className="modal-backdrop" role="presentation" onClick={() => setShowRecommendPicker(false)}><div className="modal recommend-picker" role="dialog" aria-modal="true" aria-label="추천할 익데 선택" onClick={(event) => event.stopPropagation()}><div className="section-heading"><div><p className="eyebrow">ADD RECOMMENDATION</p><h2>추천할 익데 선택</h2></div><button className="icon-button" onClick={() => setShowRecommendPicker(false)}><X size={18}/></button></div><input className="search" value={recommendQuery} onChange={(event) => setRecommendQuery(event.target.value)} placeholder="레벨 이름 또는 순위 검색"/><div className="recommend-picker-list">{levels.filter((level) => { const q = recommendQuery.trim().toLowerCase(); return !q || level.name.toLowerCase().includes(q) || String(level.position ?? "").includes(q); }).slice(0, 40).map((level) => <button className="friend-row recommend-level-option" key={level.id} onClick={() => { setRecommendLevel(level); setShowRecommendPicker(false); }}><span>#{level.position ?? "—"} {level.name}</span><Plus size={16}/></button>)}</div></div></div>}

    {bucketAddLevel && <div className="modal-backdrop" role="presentation" onClick={() => setBucketAddLevel(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="버킷리스트 선택" onClick={(event) => event.stopPropagation()}><div className="section-heading"><div><p className="eyebrow">ADD TO BUCKET</p><h2>추가할 버킷리스트 선택</h2><p className="muted">#{bucketAddLevel.position ?? "—"} {bucketAddLevel.name}</p></div><button className="icon-button" onClick={() => setBucketAddLevel(null)}><X size={18}/></button></div><select value={bucketAddTargetId} onChange={(event) => setBucketAddTargetId(event.target.value)}>{buckets.map((bucket) => <option key={bucket.id} value={bucket.id}>{bucket.title}</option>)}</select><button className="primary full-button" disabled={!bucketAddTargetId} onClick={() => void addToBucket(bucketAddTargetId, bucketAddLevel)}>선택한 목록에 추가</button></div></div>}

    {levelDetail && <div className="modal-backdrop" role="presentation" onClick={() => { setLevelDetail(null); setLevelDetailError(""); }}><div className="modal level-detail-modal level-detail-redesign" role="dialog" aria-modal="true" aria-label="레벨 상세정보" onClick={(event) => event.stopPropagation()}>
      <div className="level-detail-header"><div><p className="eyebrow">AREDL LEVEL #{levelDetail.position ?? "—"}</p><h2>{levelDetail.name}</h2><div className="level-detail-badges"><span>AREDL LEVEL ID · {levelDetail.id}</span>{levelDetail.difficulty && <span>{levelDetail.difficulty}</span>}</div></div><button className="icon-button" onClick={() => { setLevelDetail(null); setLevelDetailError(""); }} aria-label="닫기"><X size={18}/></button></div>
      {levelDetailLoading ? <div className="level-detail-loading"><RefreshCw size={20} className="spin"/> 레벨 상세정보를 불러오는 중...</div> : <>
        {levelDetailError && <div className="notice-inline">일부 상세정보를 가져오지 못했습니다: {levelDetailError}</div>}
        <section className="creator-summary"><small>CREATORS</small><button className="creator-expand" onClick={() => setShowAllCreators((value) => !value)}>{levelCreatorNames.length ? `by ${levelCreatorNames[0]}${levelCreatorNames.length > 1 ? ` 외 ${levelCreatorNames.length - 1}명` : ""}` : `by ${levelDetail.creator || "정보 없음"}`}<ChevronDown size={16}/></button>
          {showAllCreators && <div className="creator-list">{(levelCreatorNames.length ? levelCreatorNames : levelDetail.creator ? [levelDetail.creator] : []).map((name, index) => <span key={`${name}-${index}`}>{name}</span>)}</div>}
        </section>
        {(levelDetail.showcase || levelDetail.video) && <section className="showcase-feature"><div className="level-detail-section-title">SHOWCASE</div>{(() => { const url = levelDetail.showcase || levelDetail.video || ""; const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/); return match ? <iframe src={`https://www.youtube-nocookie.com/embed/${match[1]}`} title={`${levelDetail.name} showcase`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen/> : <a href={url} target="_blank" rel="noreferrer" className="level-showcase-link"><span className="level-showcase-play">▶</span><strong>쇼케이스 영상 열기</strong></a>; })()}</section>}
        <section className="level-detail-information"><div className="level-detail-section-title">LEVEL INFORMATION</div><div className="level-detail-grid">
          <div className="level-detail-field"><small>AREDL LEVEL ID</small><strong title={levelDetail.id}>{levelDetail.id}</strong><button className="text-button" onClick={() => void navigator.clipboard?.writeText(levelDetail.id)}>ID 복사</button></div>
          <div className="level-detail-field"><small>GEOMETRY DASH MAP ID</small><strong>{levelDetail.gameLevelId || "미등록"}</strong>{levelDetail.gameLevelId && <a href={`https://www.boomlings.com/database/downloadGJLevel22.php?levelID=${encodeURIComponent(levelDetail.gameLevelId)}`} target="_blank" rel="noreferrer">맵 정보 열기 ↗</a>}</div>
          <div className="level-detail-field"><small>PUBLISHER</small><strong>{levelDetail.publisher || "정보 없음"}</strong></div>
          <div className="level-detail-field"><small>VERIFIER</small><strong>{levelDetail.verifier || "정보 없음"}</strong></div>
          <div className="level-detail-field"><small>LENGTH</small><strong>{levelDetail.length || "정보 없음"}</strong></div>
        </div><div className="level-detail-tags"><div className="level-detail-section-title">MAP TAGS</div><div className="tag-row">{levelDetail.tags.length ? levelDetail.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>) : <span className="muted">등록된 태그가 없습니다.</span>}</div></div></section>
        <section className="level-comments"><div className="level-detail-section-title">COMMENTS <span>{levelComments.length}</span></div>
          <div className="comment-composer">
  {userId ? (() => {
    const commentLevelId = levelDetail.gameLevelId;

    const myComment = levelComments.find(
      (comment) =>
        comment.user_id === userId &&
        comment.level_id === commentLevelId
    );

    const isLocked = !!myComment && !editingCommentId;

    return (
      <>
        <textarea
          value={commentDraft}
          maxLength={1000}
          disabled={commentsLoading || isLocked || commentBusy}
          onChange={(event) => setCommentDraft(event.target.value)}
          placeholder={
            isLocked
              ? "이미 댓글을 작성했습니다. 기존 댓글을 수정할 수 있습니다."
              : "이 레벨에 대한 의견을 남겨보세요. (최대 1000자)"
          }
        />

        <div>
          <small>{commentDraft.length}/1000</small>

          {!isLocked && (
            <button
              className="primary small-button"
              disabled={
                !commentDraft.trim() ||
                commentBusy ||
                commentsLoading ||
                !commentLevelId
              }
              onClick={() => void submitLevelComment()}
            >
              {commentBusy ? (
                <RefreshCw size={14} className="spin" />
              ) : (
                <Send size={14} />
              )}
              {editingCommentId ? "수정 완료" : "댓글 작성"}
            </button>
          )}

          {editingCommentId && (
            <button
              className="small-button"
              disabled={commentBusy}
              onClick={() => {
                setEditingCommentId(null);
                setCommentDraft("");
              }}
            >
              취소
            </button>
          )}
        </div>

        {isLocked && (
          <small className="muted">
            댓글은 레벨당 한 번만 작성할 수 있습니다. 수정 버튼으로 내용을 변경하세요.
          </small>
        )}
      </>
    );
  })() : (
    <p className="muted">댓글을 작성하려면 로그인해 주세요.</p>
  )}
</div>
          {commentsLoading ? <div className="level-detail-loading"><RefreshCw size={17} className="spin"/> 댓글을 불러오는 중...</div> : levelComments.length ? <div className="comment-list">{levelComments.map((comment) => <article className="comment-item" key={comment.id}><div className="comment-meta"><strong>{comment.user_id === userId ? (profile?.gd_nickname || "나") : (commentAuthors[comment.user_id] || `유저 ${comment.user_id.slice(0, 8)}`)}</strong><time>{new Date(comment.created_at).toLocaleString("ko-KR")}</time></div><p>{comment.content}</p><div className="comment-actions"><button className={commentLikes[comment.id]?.liked ? "liked" : ""} onClick={() => void toggleCommentLike(comment.id)}><Heart size={14} fill={commentLikes[comment.id]?.liked ? "currentColor" : "none"}/> {commentLikes[comment.id]?.count ?? 0}</button>{comment.user_id === userId && <><button onClick={() => { setEditingCommentId(comment.id); setCommentDraft(comment.content); }}>수정</button><button onClick={() => void deleteLevelComment(comment.id)}>삭제</button></>}</div></article>)}</div> : <p className="empty">아직 댓글이 없습니다. 첫 댓글을 남겨보세요.</p>}
        </section>
      </>}
      <div className="level-detail-actions"><button className="small-button" onClick={() => { const found = levels.find((item) => item.id === levelDetail.id) ?? levelDetail; void toggleFavorite(found); }}><Heart size={15}/> 즐겨찾기</button><button className="small-button" onClick={() => { const found = levels.find((item) => item.id === levelDetail.id) ?? levelDetail; setBucketAddLevel(found); setBucketAddTargetId(buckets[0]?.id ?? ""); setLevelDetail(null); }}><Bookmark size={15}/> 버킷 추가</button><button className="primary" onClick={() => { const found = levels.find((item) => item.id === levelDetail.id) ?? levelDetail; setSelectedLevel(found); setLevelDetail(null); }}><Trophy size={15}/> 클리어 등록</button></div>
    </div></div>}

    {selectedLevel && <div className="modal-backdrop" role="presentation" onClick={() => setSelectedLevel(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="클리어 등록" onClick={(event) => event.stopPropagation()}><div className="section-heading"><div><p className="eyebrow">CLEAR SUBMISSION</p><h2>#{selectedLevel.position} {selectedLevel.name}</h2></div><button className="icon-button" onClick={() => setSelectedLevel(null)}><X size={18}/></button></div><label>플레이 기기<select value={clearDevice} onChange={(event) => setClearDevice(event.target.value as Device)}><option value="PC">PC</option><option value="Mobile">모바일</option><option value="iPad">iPad</option></select></label><label className="check-line"><input type="checkbox" checked={cbf} onChange={(event) => setCbf(event.target.checked)}/> CBF 사용</label>{!cbf && <label>FPS<input type="number" min="1" max="10000" value={fps} onChange={(event) => setFps(event.target.value)}/></label>}<p className="muted">예상 획득 점수: <strong>{scoreForAredlPosition(selectedLevel.position ?? 0, clearDevice === "Mobile" ? "Mobile" : "PC").toFixed(2)} P</strong></p><button className="primary full-button" disabled={busy} onClick={() => void registerClear(selectedLevel)}><Check size={17}/> 클리어 완료</button></div></div>}


    {celebration && <div className="celebration" role="status"><div className="confetti">{Array.from({ length: 36 }, (_, index) => <i key={index} style={{ "--i": index } as CSSProperties}/>)}</div><div className="celebration-card"><Sparkles size={36}/><p className="eyebrow">CLEAR REGISTERED</p><h2>LEVEL CLEARED!</h2><strong>+{celebration.points.toFixed(2)} P</strong>{celebration.rankUp && <p className="rank-up"><ChevronUpIcon/> 리더보드 순위 갱신을 확인해 보세요!</p>}<span>기록이 저장되었습니다.</span><button className="small-button celebration-skip" onClick={() => setCelebration(null)}>컷씬 건너뛰기 <ChevronRight size={14}/></button></div></div>}
    <footer>EXTREME HUB <span>· Geometry Dash Extreme Demon Community</span></footer>
  </main>;
}

function ChevronUpIcon() { return <ChevronRight size={16}/>; }
