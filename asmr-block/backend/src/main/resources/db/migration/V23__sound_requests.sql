-- =====================================================
-- V23: "이런 소리 들려주세요" 요청판
--   sound_request: 듣는 사람이 듣고 싶은 소리를 한 줄로 (트리거 묶음은 골라도 되고 안 골라도 됨)
--   sound_request_vote: "나도" (쓴 사람도 처음부터 한 표), 표 수는 이 표에서 셈
--   block.request_id: 이 요청에 답하려고 올린 블록 → 승인되면 "나도"를 누른 사람들에게 알림 (REQUEST_ANSWERED)
--   users.notify_request: 요청한 소리 소식 끄기
--   report: 요청도 신고할 수 있음 (REQUEST) → 관리자가 숨김 (is_hidden)
-- =====================================================
CREATE TABLE sound_request (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text        VARCHAR(80) NOT NULL,
    category_id BIGINT      REFERENCES sound_category(id),
    is_hidden   BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMP   NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_sound_request_user ON sound_request (user_id, created_at);
CREATE INDEX idx_sound_request_created ON sound_request (created_at DESC) WHERE is_hidden = false;
COMMENT ON TABLE sound_request IS '듣고 싶은 소리 요청 (공개, 크리에이터가 보고 녹음)';

CREATE TABLE sound_request_vote (
    request_id BIGINT    NOT NULL REFERENCES sound_request(id) ON DELETE CASCADE,
    user_id    BIGINT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (request_id, user_id)
);
CREATE INDEX idx_sound_request_vote_user ON sound_request_vote (user_id);
COMMENT ON TABLE sound_request_vote IS '요청에 "나도"를 누른 사람';

ALTER TABLE block ADD COLUMN request_id BIGINT REFERENCES sound_request(id) ON DELETE SET NULL;
CREATE INDEX idx_block_request ON block (request_id) WHERE request_id IS NOT NULL;
COMMENT ON COLUMN block.request_id IS '이 블록이 답한 요청 (올릴 때 고름)';

ALTER TABLE users ADD COLUMN notify_request BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE notification DROP CONSTRAINT chk_notification_type;
ALTER TABLE notification ADD CONSTRAINT chk_notification_type CHECK (type IN (
    'BLOCK_APPROVED', 'BLOCK_REJECTED', 'BLOCK_COLLECTED', 'COMBO_COLLECTED', 'REQUEST_ANSWERED'));

ALTER TABLE report DROP CONSTRAINT chk_report_target;
ALTER TABLE report ADD CONSTRAINT chk_report_target CHECK (target_type IN ('BLOCK', 'PLAYLIST', 'USER', 'REQUEST'));
