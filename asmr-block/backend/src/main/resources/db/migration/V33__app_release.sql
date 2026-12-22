-- =====================================================
-- V33: 앱 버전 안내 (업데이트 안내)
--   min_version보다 낮은 앱 → "업데이트가 필요해요" 화면 (넘어갈 수 없음, 스토어로)
--   latest_version보다 낮은 앱 → 홈에 "새 버전이 나왔어요" 띠 (닫으면 그 버전은 다시 안 나옴)
--   관리자 페이지 "앱 버전" 탭에서 바꿈. 처음엔 둘 다 0.0.0이라 아무 안내도 없음
--   store_url = 업데이트 버튼이 여는 곳 (애플은 앱을 등록해야 주소가 생겨서 처음엔 비어 있음 → 앱이 웹사이트를 엶)
-- =====================================================
CREATE TABLE app_release (
    platform       VARCHAR(10)  PRIMARY KEY CHECK (platform IN ('android', 'ios')),
    min_version    VARCHAR(20)  NOT NULL DEFAULT '0.0.0',
    latest_version VARCHAR(20)  NOT NULL DEFAULT '0.0.0',
    store_url      VARCHAR(300),
    updated_at     TIMESTAMP    NOT NULL DEFAULT NOW()
);
COMMENT ON TABLE app_release IS '앱 버전 안내 (최소 버전보다 낮으면 업데이트 필수, 최신 버전보다 낮으면 새 버전 안내)';

INSERT INTO app_release (platform, store_url) VALUES
    ('android', 'https://play.google.com/store/apps/details?id=com.asmrblock.app'),
    ('ios', NULL);
