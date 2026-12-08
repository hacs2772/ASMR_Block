-- =====================================================
-- V25: 블록 찜하기 (나중에 사려고 담아 두기)
--   담거나 사서 내 블록함에 들어오면 찜에서 저절로 빠짐 (트리거)
-- =====================================================
CREATE TABLE user_block_wish (
    user_id    BIGINT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    block_id   BIGINT    NOT NULL REFERENCES block(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, block_id)
);
CREATE INDEX idx_user_block_wish_block ON user_block_wish (block_id);
COMMENT ON TABLE user_block_wish IS '찜한 블록 (내 블록함에 들어오면 빠짐)';

CREATE FUNCTION drop_wish_on_collect() RETURNS trigger AS $$
BEGIN
    DELETE FROM user_block_wish WHERE user_id = NEW.user_id AND block_id = NEW.block_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_user_block_drop_wish
    AFTER INSERT ON user_block
    FOR EACH ROW EXECUTE FUNCTION drop_wish_on_collect();
