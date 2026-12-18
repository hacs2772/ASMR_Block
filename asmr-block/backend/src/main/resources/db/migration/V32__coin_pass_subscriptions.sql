-- V32: 코인 패스 (구독 = 매달 코인)
--   스토어 자동 갱신 구독 하나(app.iap.subscriptions)를 사면 한 달마다 충전 코인이 들어옴 (내역 SUBSCRIPTION, 크리에이터 정산 대상).
--   한 기간(구글 주문번호 · 애플 거래번호)마다 한 번만 (coin_transaction.external_id = "google:주문번호" · "apple:거래번호" → V31 환불도 그대로).
--   서버가 한 시간마다 갱신될 때가 된 구독을 스토어에 다시 물어보고(애플은 서버 알림으로도) 새 기간이면 코인을 넣음.

CREATE TABLE coin_subscription (
    id          BIGSERIAL     PRIMARY KEY,
    user_id     BIGINT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform    VARCHAR(10)   NOT NULL,
    product_id  VARCHAR(100)  NOT NULL,
    store_ref   VARCHAR(4000) NOT NULL,
    status      VARCHAR(20)   NOT NULL,
    auto_renew  BOOLEAN       NOT NULL DEFAULT TRUE,
    expires_at  TIMESTAMP,
    test        BOOLEAN       NOT NULL DEFAULT FALSE,
    checked_at  TIMESTAMP     NOT NULL DEFAULT now(),
    created_at  TIMESTAMP     NOT NULL DEFAULT now(),
    updated_at  TIMESTAMP     NOT NULL DEFAULT now(),
    CONSTRAINT chk_coin_subscription_platform CHECK (platform IN ('android', 'ios')),
    CONSTRAINT chk_coin_subscription_status CHECK (status IN ('ACTIVE', 'CANCELED', 'GRACE', 'ON_HOLD', 'PENDING', 'EXPIRED', 'REVOKED'))
);

-- 같은 구독(구글 결제 토큰 · 애플 처음 거래번호)은 한 계정에만. 토큰이 길 수 있어 md5로 색인
CREATE UNIQUE INDEX uq_coin_subscription_ref ON coin_subscription (platform, md5(store_ref));
CREATE INDEX idx_coin_subscription_user ON coin_subscription (user_id);
CREATE INDEX idx_coin_subscription_due ON coin_subscription (expires_at)
    WHERE status IN ('ACTIVE', 'CANCELED', 'GRACE', 'ON_HOLD', 'PENDING');

COMMENT ON TABLE coin_subscription IS '코인 패스 구독 (스토어 자동 갱신 구독, 기간마다 충전 코인)';
COMMENT ON COLUMN coin_subscription.store_ref IS '구글 = 결제 토큰(purchaseToken) · 애플 = 처음 거래번호(originalTransactionId)';
COMMENT ON COLUMN coin_subscription.status IS 'ACTIVE 갱신 중 · CANCELED 해지함(기간 끝까지 씀) · GRACE·ON_HOLD 결제 문제 · PENDING 결제 대기 · EXPIRED 끝남 · REVOKED 환불·취소';
COMMENT ON COLUMN coin_subscription.test IS '테스트 결제 (구글 라이선스 테스터 · 애플 샌드박스)';
COMMENT ON COLUMN coin_subscription.checked_at IS '스토어에 마지막으로 물어본 때';

ALTER TABLE coin_transaction DROP CONSTRAINT chk_coin_transaction_type;
ALTER TABLE coin_transaction ADD CONSTRAINT chk_coin_transaction_type CHECK (type IN (
    'GRANT', 'PURCHASE', 'CHARGE', 'REFUND', 'WELCOME', 'INVITE', 'DEBT', 'SUBSCRIPTION'));

ALTER TABLE notification DROP CONSTRAINT chk_notification_type;
ALTER TABLE notification ADD CONSTRAINT chk_notification_type CHECK (type IN (
    'BLOCK_APPROVED', 'BLOCK_REJECTED', 'BLOCK_COLLECTED', 'COMBO_COLLECTED', 'REQUEST_ANSWERED',
    'COIN_WELCOME', 'COIN_INVITED', 'COIN_INVITE_FRIEND', 'NEW_BLOCK', 'COIN_REFUNDED', 'COIN_PASS'));
