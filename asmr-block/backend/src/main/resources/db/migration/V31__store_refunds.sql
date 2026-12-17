-- V31: 스토어 환불 → 코인 회수
--   구글 "무효화된 구매"·애플 서버 알림으로 환불된 충전을 찾으면 그 충전의 코인을 뺌 (충전 코인 → 받은 코인 순).
--   이미 써서 모자라면 users.coin_debt(갚을 코인)로 남기고, 다음에 들어오는 코인으로 먼저 갚음 (내역 DEBT).
--   환불된 코인으로 산 블록의 크리에이터 몫은 아직 정산 안 했으면 그만큼 뺌 (block_purchase.refunded_coins)

ALTER TABLE users ADD COLUMN coin_debt INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD CONSTRAINT chk_users_coin_debt CHECK (coin_debt >= 0);
COMMENT ON COLUMN users.coin_debt IS '갚을 코인 (환불된 충전 코인을 이미 써서 못 뺀 만큼, 다음에 들어오는 코인으로 먼저 갚음)';

ALTER TABLE coin_transaction ADD COLUMN debt_amount INTEGER NOT NULL DEFAULT 0;
COMMENT ON COLUMN coin_transaction.debt_amount IS '갚을 코인 변화 (+ 환불로 생김 / - 갚음)';

ALTER TABLE coin_transaction DROP CONSTRAINT chk_coin_transaction_type;
ALTER TABLE coin_transaction ADD CONSTRAINT chk_coin_transaction_type CHECK (type IN (
    'GRANT', 'PURCHASE', 'CHARGE', 'REFUND', 'WELCOME', 'INVITE', 'DEBT'));

ALTER TABLE block_purchase ADD COLUMN refunded_coins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE block_purchase ADD CONSTRAINT chk_block_purchase_refunded CHECK (refunded_coins >= 0 AND refunded_coins <= paid_coins);
COMMENT ON COLUMN block_purchase.refunded_coins IS '이 구매에 쓴 충전 코인 중 환불된 결제에서 온 것 (그만큼 크리에이터 몫을 뺌)';

ALTER TABLE notification DROP CONSTRAINT chk_notification_type;
ALTER TABLE notification ADD CONSTRAINT chk_notification_type CHECK (type IN (
    'BLOCK_APPROVED', 'BLOCK_REJECTED', 'BLOCK_COLLECTED', 'COMBO_COLLECTED', 'REQUEST_ANSWERED',
    'COIN_WELCOME', 'COIN_INVITED', 'COIN_INVITE_FRIEND', 'NEW_BLOCK', 'COIN_REFUNDED'));
