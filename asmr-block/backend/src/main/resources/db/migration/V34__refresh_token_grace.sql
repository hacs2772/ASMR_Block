-- 로그인 유지 토큰(refresh_token) 겹쳐 쓰기 여유 시간 (V34)
-- 토큰은 한 번 쓰면 새 것으로 바뀌고, 이미 바뀐 토큰이 다시 오면 훔쳐 간 것으로 보고 그 사람의 로그인을 모두 끊음.
-- 그런데 웹에서 탭 두 개가 동시에 갱신하거나, 새 토큰을 담은 대답이 오다가 끊겨도 같은 일이 생겨 멀쩡한 사람이 로그아웃됐음
-- → 새 것으로 바뀐 시각(rotated_at)을 적어 두고, 아주 잠깐(1분) 안에 다시 온 것은 받아 줌. 로그아웃·모두 끊기로 못 쓰게 된 토큰은 비워 둠
ALTER TABLE refresh_token ADD COLUMN rotated_at TIMESTAMP;

COMMENT ON COLUMN refresh_token.rotated_at IS '갱신으로 새 토큰으로 바뀐 시각 (로그아웃·모두 폐기면 NULL). 1분 안의 재사용은 허용';

-- 기한이 지난 토큰을 매일 지울 때
CREATE INDEX idx_refresh_token_expires ON refresh_token(expires_at);
