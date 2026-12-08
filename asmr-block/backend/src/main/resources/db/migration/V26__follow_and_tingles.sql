-- =====================================================
-- V26: 크리에이터 팔로우 · "팅글 왔어요" 표시 · 팅글 찾기 테스트
--   user_follow_creator: 팔로우 → 그 크리에이터의 새 블록이 승인되면 알림 (NEW_BLOCK, 끄기 users.notify_follow)
--   block_tingle: 듣다가 팅글이 온 블록에 한 번 누르기 (한 사람·한 블록·하루(한국 날짜) 한 번)
--     → 요즘 팅글 많이 오는 블록 · 크리에이터 통계 · 내 취향 점수
--   user_tingle_test: 트리거 묶음마다 10초씩 들어 보고 고른 답 (최근 한 번만, 2 = 팅글 와요 · 1 = 괜찮아요 · 0 = 별로) → 내 취향 점수
-- =====================================================
CREATE TABLE user_follow_creator (
    user_id    BIGINT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    creator_id BIGINT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, creator_id),
    CONSTRAINT chk_follow_not_self CHECK (user_id <> creator_id)
);
CREATE INDEX idx_user_follow_creator_creator ON user_follow_creator (creator_id);
COMMENT ON TABLE user_follow_creator IS '팔로우한 크리에이터 (새 블록 알림)';

ALTER TABLE users ADD COLUMN notify_follow BOOLEAN NOT NULL DEFAULT TRUE;
COMMENT ON COLUMN users.notify_follow IS '팔로우한 크리에이터의 새 블록 알림';

CREATE TABLE block_tingle (
    user_id     BIGINT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    block_id    BIGINT    NOT NULL REFERENCES block(id) ON DELETE CASCADE,
    day         DATE      NOT NULL,
    playlist_id BIGINT    REFERENCES playlist(id) ON DELETE SET NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, block_id, day)
);
CREATE INDEX idx_block_tingle_block ON block_tingle (block_id, created_at);
CREATE INDEX idx_block_tingle_created ON block_tingle (created_at);
COMMENT ON TABLE block_tingle IS '"팅글 왔어요" 표시 (한 사람·한 블록·하루 한 번, 날짜는 한국 기준)';

CREATE TABLE user_tingle_test (
    user_id     BIGINT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id BIGINT    NOT NULL REFERENCES sound_category(id) ON DELETE CASCADE,
    score       SMALLINT  NOT NULL CHECK (score BETWEEN 0 AND 2),
    created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, category_id)
);
COMMENT ON TABLE user_tingle_test IS '팅글 찾기 테스트 답 (트리거 묶음마다, 2 팅글 와요 · 1 괜찮아요 · 0 별로)';

ALTER TABLE notification DROP CONSTRAINT chk_notification_type;
ALTER TABLE notification ADD CONSTRAINT chk_notification_type CHECK (type IN (
    'BLOCK_APPROVED', 'BLOCK_REJECTED', 'BLOCK_COLLECTED', 'COMBO_COLLECTED', 'REQUEST_ANSWERED',
    'COIN_WELCOME', 'COIN_INVITED', 'COIN_INVITE_FRIEND', 'NEW_BLOCK'));
