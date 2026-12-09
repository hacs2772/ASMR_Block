-- V29: 조합 안의 블록마다 소리 위치(왼쪽·가운데·오른쪽)와 크기
--   pan    = -100(왼쪽 귀) ~ 0(가운데) ~ 100(오른쪽 귀)
--   volume = 이 블록만의 크기(%) 10 ~ 150, 기본 100 (줄 볼륨과 곱해짐)
-- 기본값(0, 100)이면 완성본을 만드는 방법이 예전과 똑같아서, 이미 만든 완성본은 그대로 씀
ALTER TABLE playlist_block ADD COLUMN pan SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE playlist_block ADD COLUMN volume SMALLINT NOT NULL DEFAULT 100;
ALTER TABLE playlist_block ADD CONSTRAINT chk_playlist_block_pan CHECK (pan BETWEEN -100 AND 100);
ALTER TABLE playlist_block ADD CONSTRAINT chk_playlist_block_volume CHECK (volume BETWEEN 10 AND 150);

COMMENT ON COLUMN playlist_block.pan IS '소리 위치: -100 왼쪽 귀 ~ 0 가운데 ~ 100 오른쪽 귀';
COMMENT ON COLUMN playlist_block.volume IS '이 블록만의 크기(%): 10~150, 기본 100';
