적용 방법
1. Supabase SQL Editor에서 bucket_lists_owner_id_fix.sql 내용을 실행합니다.
2. app/page.tsx를 프로젝트의 app/page.tsx에 덮어씁니다.
3. 개발 서버를 재시작합니다.

변경 사항
- bucket_lists 조회 조건: user_id -> owner_id
- bucket_lists 생성 시 소유자 필드: user_id -> owner_id
- RLS 정책은 owner_id 기준으로 설정

주의
이 수정은 bucket_lists 테이블의 기존 owner_id 컬럼을 사용합니다.
profiles 및 clears 테이블의 컬럼 구조는 별도로 변경하지 않습니다.

추가 변경사항 (2026-12)
- 추천 레벨 정렬: 최근순 / 좋아요순 / 싫어요순
- 클리어 기록 검색(레벨명 또는 AREDL 순위)
- 추천 레벨에서 내 버킷리스트로 바로 추가
- 모바일 클리어 점수 10% 가산, 모든 유효 클리어 최소 1점
- 알림 20개 초과 시 정리 권장 안내
- 방명록 등록 시 프로필 소유자에게 알림을 생성하는 SQL 트리거

Supabase SQL Editor에서 GUESTBOOK-NOTIFICATION-MIGRATION.sql을 실행해야
방명록 알림이 작동합니다. 점수 변경은 새 클리어 등록/갱신부터 적용됩니다.
기존 클리어 점수 및 leaderboard_view는 별도 데이터 마이그레이션이 필요할 수 있습니다.


기존 0점 클리어 기록 점수 정상화
- Supabase SQL Editor에서 LEGACY-CLEAR-SCORE-NORMALIZATION.sql을 실행합니다.
- points가 0 또는 NULL인 기록만 현재 점수 공식으로 재계산합니다.
- 기존에 0보다 큰 점수는 변경하지 않습니다.
- Mobile 기록에는 10% 가산되며 PC/iPad는 기본 점수를 적용합니다.
- 실행 후 마지막 검증 SELECT 결과에 유효한 AREDL 순위를 가진 0점 기록이 없어야 합니다.


추가 기능 적용 (관리자 / 모바일 리더보드 / 프로필 색상)
1. Supabase SQL Editor에서 REMAINING-FEATURES-MIGRATION.sql 실행
2. 배포 환경 변수에 ADMIN_USER_IDS와 SUPABASE_SERVICE_ROLE_KEY 설정
   - ADMIN_USER_IDS에는 관리자 권한을 부여할 Supabase Auth 사용자 UUID를 쉼표로 구분해 입력
   - SUPABASE_SERVICE_ROLE_KEY는 서버 전용으로 설정하며 NEXT_PUBLIC_ 접두사를 붙이지 않음
3. 서버를 재시작 또는 재배포
4. 관리자는 설정한 계정으로 로그인해야 관리자 탭이 표시됨

관리 API는 서버에서 관리자 UUID allowlist를 확인한 뒤 service role로 실행하므로
일반 사용자는 UI를 조작해도 다른 유저의 기록을 수정할 수 없습니다.
