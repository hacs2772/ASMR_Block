-- =====================================================
-- V28: 크리에이터 소개 꾸미기
--   bio: 한 줄 소개 (100자, 링크는 못 넣음) · links: 유튜브·인스타 같은 링크 3개까지 (줄바꿈으로 나눔, http(s)만)
--   avatar_key: 올린 프로필 사진 (avatars/{id}-{랜덤}.jpg, 256px 정사각형). 없으면 예전 profile_image 주소
--   신고로 사람을 숨기면 소개·링크·사진도 지움, 탈퇴하면 지움
-- =====================================================
ALTER TABLE users ADD COLUMN bio VARCHAR(100);
ALTER TABLE users ADD COLUMN links VARCHAR(1000);
ALTER TABLE users ADD COLUMN avatar_key VARCHAR(300);
COMMENT ON COLUMN users.bio IS '크리에이터 한 줄 소개';
COMMENT ON COLUMN users.links IS '크리에이터 링크 (줄바꿈으로 나눈 http(s) 주소, 3개까지)';
COMMENT ON COLUMN users.avatar_key IS '올린 프로필 사진 파일 키 (256px jpg)';
