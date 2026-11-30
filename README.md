# Extreme Hub

Next.js, TypeScript, Supabase로 만든 Geometry Dash 익스트림 데몬 커뮤니티 및 리더보드 프로젝트입니다.

## 준비물
- Node.js 20.9 이상
- npm
- Supabase 프로젝트
- Discord Developer Portal 애플리케이션

## 설치 및 실행
1. `.env.example` 파일을 복사해 `.env.local` 파일을 만듭니다.
2. `.env.local`에 Supabase 프로젝트 URL과 Anon Key를 입력합니다.
3. Supabase SQL Editor에서 `supabase/schema.sql`을 실행합니다.
4. 아래의 Discord OAuth 설정을 완료합니다.
5. `npm install` 후 `npm run dev`를 실행합니다. Windows에서는 `start.bat`을 실행해도 됩니다.
6. 브라우저에서 `http://localhost:3000`을 엽니다.

## Discord 로그인 설정

로그인 시 `Unsupported provider: provider is not enabled`가 표시된다면 Supabase에서 Discord 로그인이 활성화되지 않은 상태입니다.

1. Supabase 대시보드에서 **Authentication → Providers → Discord**로 이동합니다.
2. Discord Provider를 활성화합니다.
3. Discord Developer Portal에서 애플리케이션을 만들고 OAuth2 Client ID와 Client Secret을 복사해 Supabase의 Discord Provider 설정에 입력합니다.
4. Supabase가 표시하는 Callback URL(일반적으로 `https://<project-ref>.supabase.co/auth/v1/callback`)을 Discord Developer Portal의 OAuth2 Redirects에 등록합니다.
5. Supabase Authentication URL Configuration의 Site URL을 배포 주소로 설정하고, Redirect URLs에 `http://localhost:3000/auth/callback` 및 실제 배포 주소의 `/auth/callback`을 추가합니다.

## AREDL API

기본 API 주소는 `https://api.aredl.net/v2/api/aredl`입니다. 서버 라우트가 `/levels`를 요청하고 일반적인 응답 구조를 정규화합니다. 필요하면 `AREDL_API_BASE` 환경 변수로 변경할 수 있습니다.

## 구현 상태
- 구현: 반응형 대시보드, AREDL 레벨 프록시/검색, Supabase Discord OAuth 흐름, 클리어 등록 API, 리더보드 API, 버킷 리스트 API 및 DB 스키마, 실력 레이더 차트 기반
- 설정 필요: Supabase 프로젝트, Discord OAuth 제공자, SQL 스키마 실행
- 리더보드와 프로필 데이터는 실제 사용자 및 클리어 기록이 있어야 표시할 수 있습니다.
- 클리어 점수 공식은 `lib/scoring.ts`에서 설정하며, 같은 플레이어의 같은 AREDL 레벨 중 최고 점수만 반영합니다.
- 스킬 분류는 확인된 AREDL 태그만 사용합니다. `Duals`를 `2P`로 취급하지 않으며 Physical 태그는 확인 전까지 매핑하지 않습니다.

## 보안 참고
브라우저 코드에 Supabase Service Role Key를 노출하지 마세요. 이 프로젝트는 공개 Anon Key와 RLS 정책을 사용합니다.
"# EXTREME-HUB" 


## 추가 기능 적용 (2026-11)
기존 `supabase/` 폴더는 변경하지 않았습니다. 새 기능에 필요한 테이블/컬럼/제한은 프로젝트 루트의 `FEATURES-MIGRATION.sql`에 별도 정리했습니다.

1. Supabase SQL Editor에서 `FEATURES-MIGRATION.sql`을 실행합니다.
2. Vercel 환경변수 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`가 설정되어 있는지 확인합니다.
3. `npm install` 후 `npm run typecheck`, `npm run build`를 실행합니다.
4. `npm run dev`로 로그인, 클리어 등록, 버킷리스트, 추천 알림을 확인합니다.

### 추가된 기능
- 버킷리스트 계정당 최대 3개, 리스트당 최대 30개 레벨 제한 (DB 트리거 포함)
- 버킷 설명 및 프로필 소개 (각 20자)
- 프로필 이미지 HTTPS URL
- 즐겨찾기 레벨
- 공개 프로필의 클리어, 공개 버킷리스트, 즐겨찾기 표시
- 버킷리스트 좋아요 및 인기순 정렬
- 친구 GD 닉네임 검색 후 레벨 추천 알림
- 추천 수락/무시, 알림 읽음/삭제
- 클리어 등록 축하 애니메이션과 순위 상승 안내
- 접기 가능한 AREDL 순위 사이드바

주의: `FEATURES-MIGRATION.sql`은 새 `eh_` 테이블을 만들고 기존 `profiles`에 `description` 컬럼만 추가합니다. 기존 `supabase/` 폴더나 기존 테이블 정의는 덮어쓰지 않습니다.


## 최신 버킷리스트 및 커뮤니티 투표 개선
다음 SQL을 Supabase SQL Editor에서 순서대로 실행합니다.
1. `FEATURES-MIGRATION.sql` (기본 추가 테이블)
2. `IMPROVEMENTS-MIGRATION.sql` (공개 버킷리스트, 썸네일, 공개 추천)
3. `VOTING-MIGRATION.sql` (좋아요/싫어요 투표 테이블)
4. `BUCKET-ORDER-MIGRATION.sql` (레벨 순서 저장 및 공개 소유자 닉네임 조회)

`app/page.tsx`에는 버킷리스트 미리보기(최대 2개), 소유자 GD 닉네임, 좋아요/싫어요 개수, 드래그 정렬 기능이 반영되어 있습니다. 정렬은 `순서 변경`을 누른 뒤 레벨을 드래그하고 `순서 저장`을 눌러 저장합니다. 알림 팝오버에는 새로고침 버튼을 두지 않고 열 때 자동으로 최신 알림을 조회합니다.

## Guestbook restoration

Run `GUESTBOOK-MIGRATION.sql` once in the Supabase SQL Editor to configure access to the existing `public.profile_guestbook` table. Existing entries are read directly from its `content` column and are not copied or deleted. Each author can keep one entry per profile and edit their own entry; the author or profile owner can delete an entry. The existing `enforce_guestbook_limit` trigger is preserved.

### Clear-record deletion
Run `CLEAR-DELETE-MIGRATION.sql` in the Supabase SQL Editor to enable secure deletion of only the signed-in user's own clear records.
