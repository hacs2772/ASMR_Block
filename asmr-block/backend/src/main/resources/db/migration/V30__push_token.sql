-- V30: 휴대폰 푸시 알림 (Expo 푸시, 설치용 앱에서 "휴대폰으로도 받기"를 켠 기기)
--   push_token: 기기마다 하나 (Expo가 준 주소, 한 기기는 한 사람에게만 → 다른 사람으로 로그인하면 옮겨 감)
--   notification.pushed_at: 휴대폰으로 보냈는지 (보낼 차례를 잡은 시각). 예전 알림은 이미 보낸 것으로 → 켜자마자 옛 알림이 쏟아지지 않게
CREATE TABLE push_token (
    id          BIGSERIAL    PRIMARY KEY,
    user_id     BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token       VARCHAR(200) NOT NULL UNIQUE,
    platform    VARCHAR(20),
    created_at  TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_push_token_user ON push_token (user_id);

COMMENT ON TABLE push_token IS '휴대폰 푸시 알림을 받을 기기 (Expo 푸시 토큰)';
COMMENT ON COLUMN push_token.platform IS 'ios / android';

ALTER TABLE notification ADD COLUMN pushed_at TIMESTAMP;
UPDATE notification SET pushed_at = created_at;
-- 아직 안 보낸 알림만 담는 작은 색인 (보내면 빠짐)
CREATE INDEX idx_notification_unpushed ON notification (id) WHERE pushed_at IS NULL;
COMMENT ON COLUMN notification.pushed_at IS '휴대폰 푸시로 보낼 차례를 잡은 시각 (NULL = 아직)';
