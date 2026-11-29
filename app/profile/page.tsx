import { UserRound } from "lucide-react";
import { SkillRadar } from "@/components/skill-radar";
import { SKILL_AXES } from "@/lib/skills";
import type { SkillAxis } from "@/lib/types";
const emptySkills = Object.fromEntries(SKILL_AXES.map((skill) => [skill, 0])) as Record<SkillAxis, number>;
export default function ProfilePage() { return <div className="page-content subpage"><div className="page-title"><p className="eyebrow">플레이어 정보</p><h1>프로필</h1><p>클리어 기록과 통계, Geometry Dash 정보를 확인하세요.</p></div><div className="profile-grid"><section className="panel"><div className="profile-placeholder"><span><UserRound size={28}/></span><h2>플레이어 프로필</h2><p>Discord로 로그인해 프로필을 만들고 지메 닉네임을 설정하세요.</p></div><div className="profile-fields"><div><span>지메 닉네임</span><strong>미설정</strong></div><div><span>총 포인트</span><strong>—</strong></div><div><span>등록된 클리어</span><strong>—</strong></div></div></section><section className="panel"><div className="section-heading"><div><p className="eyebrow">플레이어 분석</p><h2>실력 프로필</h2></div></div><SkillRadar scores={emptySkills}/><p className="panel-note">확인된 AREDL 태그 매핑만 사용합니다. Physical(피지컬)은 관련 태그를 확인한 뒤 활성화할 예정입니다.</p></section></div></div>; }
