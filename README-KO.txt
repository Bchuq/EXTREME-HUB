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
