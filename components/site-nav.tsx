import Link from "next/link";
import { Activity, Compass, Crown, ListChecks, UserRound } from "lucide-react";
const links = [
  { href: "/", label: "홈", icon: Activity },
  { href: "/levels", label: "레벨 탐색", icon: Compass },
  { href: "/leaderboard", label: "리더보드", icon: Crown },
  { href: "/buckets", label: "버킷 리스트", icon: ListChecks },
  { href: "/profile", label: "프로필", icon: UserRound },
];
export function SiteNav() {
  return <aside className="sidebar"><Link href="/" className="brand"><span className="brand-mark">EH</span><span>EXTREME<span className="brand-muted">HUB</span></span></Link>
    <p className="nav-caption">메뉴</p><nav>{links.map(({ href, label, icon: Icon }) => <Link href={href} className="nav-link" key={href}><Icon size={18} />{label}</Link>)}</nav>
    <div className="sidebar-bottom"><div className="sidebar-glow"/><p>한계를 향한 도전</p><span>Geometry Dash 커뮤니티 허브</span></div>
  </aside>;
}
