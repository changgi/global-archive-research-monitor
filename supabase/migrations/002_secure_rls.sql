-- RLS 보안 강화 + 성능 최적화
-- auth.role() → (select auth.role()) 패턴 사용

-- SELECT: 공개 읽기
-- INSERT/UPDATE/DELETE: service_role만 (서버사이드)
