-- =====================================================
-- V27: 웹·앱 오류 기록 (베타 운영용)
--   화면이 멈추거나 오류가 나면 웹·앱이 저절로 보냄 → 관리자 페이지 "오류" 탭
--   같은 오류(fingerprint = 어디서·무슨 오류)는 한 줄로 묶어 hits만 늘림, 30일 동안 안 나면 지움
--   해결로 표시했는데 다시 나면 저절로 다시 열림
-- =====================================================
CREATE TABLE client_error (
    id            BIGSERIAL    PRIMARY KEY,
    fingerprint   VARCHAR(64)  NOT NULL UNIQUE,
    client        VARCHAR(10)  NOT NULL CHECK (client IN ('web', 'app')),
    kind          VARCHAR(20)  NOT NULL,
    message       VARCHAR(500) NOT NULL,
    stack         TEXT,
    page          VARCHAR(200),
    app_version   VARCHAR(40),
    platform      VARCHAR(60),
    user_agent    VARCHAR(300),
    last_user_id  BIGINT       REFERENCES users(id) ON DELETE SET NULL,
    hits          INT          NOT NULL DEFAULT 1,
    is_resolved   BOOLEAN      NOT NULL DEFAULT FALSE,
    first_seen_at TIMESTAMP    NOT NULL DEFAULT NOW(),
    last_seen_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_client_error_open ON client_error (is_resolved, last_seen_at DESC);
COMMENT ON TABLE client_error IS '웹·앱 오류 기록 (같은 오류는 한 줄, 30일 지나면 지움)';
