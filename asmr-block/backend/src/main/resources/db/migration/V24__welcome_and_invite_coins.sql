-- =====================================================
-- V24: 환영 코인 + 친구 초대
--   첫 조합을 만들면 환영 코인 (한 번만, welcome_coins_at)
--   초대 코드(invite_code) 링크로 들어온 친구가 첫 조합을 만들면 두 사람 모두 초대 코인 (invite_rewarded_at, 초대한 사람은 최대 N명까지)
--   코인 내역 WELCOME · INVITE, 알림 COIN_WELCOME · COIN_INVITED(초대받은 사람) · COIN_INVITE_FRIEND(초대한 사람)
-- =====================================================
ALTER TABLE users ADD COLUMN invite_code VARCHAR(12);
ALTER TABLE users ADD COLUMN invited_by BIGINT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN welcome_coins_at TIMESTAMP;
ALTER TABLE users ADD COLUMN invite_rewarded_at TIMESTAMP;
CREATE UNIQUE INDEX uq_users_invite_code ON users (invite_code) WHERE invite_code IS NOT NULL;
CREATE INDEX idx_users_invited_by ON users (invited_by) WHERE invited_by IS NOT NULL;
COMMENT ON COLUMN users.invite_code IS '내 초대 코드 (처음 볼 때 만듦)';
COMMENT ON COLUMN users.invited_by IS '나를 초대한 사람';
COMMENT ON COLUMN users.welcome_coins_at IS '환영 코인을 받은 때 (첫 조합)';
COMMENT ON COLUMN users.invite_rewarded_at IS '초대 코인을 받은 때 (초대받은 사람 기준, 두 사람 모두 받음)';

ALTER TABLE coin_transaction DROP CONSTRAINT chk_coin_transaction_type;
ALTER TABLE coin_transaction ADD CONSTRAINT chk_coin_transaction_type CHECK (type IN (
    'GRANT', 'PURCHASE', 'CHARGE', 'REFUND', 'WELCOME', 'INVITE'));

ALTER TABLE notification DROP CONSTRAINT chk_notification_type;
ALTER TABLE notification ADD CONSTRAINT chk_notification_type CHECK (type IN (
    'BLOCK_APPROVED', 'BLOCK_REJECTED', 'BLOCK_COLLECTED', 'COMBO_COLLECTED', 'REQUEST_ANSWERED',
    'COIN_WELCOME', 'COIN_INVITED', 'COIN_INVITE_FRIEND'));
