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
