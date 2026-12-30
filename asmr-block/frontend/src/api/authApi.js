import axiosInstance from './axiosInstance';

export const authApi = {
  // 회원가입
  signup: async (data) => {
    const response = await axiosInstance.post('/auth/signup', data);
    return response.data;
  },

  // 로그인
  login: async (data) => {
    const response = await axiosInstance.post('/auth/login', data);
    return response.data;
  },

  // 로그아웃 (서버에서 refreshToken 폐기)
  logout: async (refreshToken) => {
    const response = await axiosInstance.post('/auth/logout', { refreshToken });
    return response.data;
  },

  // 베타 기간만: "베타로 바로 시작"을 쓸 수 있는지
  betaStatus: async () => {
    const response = await axiosInstance.get('/auth/beta');
    return response.data;
  },

  // 베타 기간만: 가입 없이 손님 계정을 만들어 바로 로그인 (email/password도 돌려줌 → 이 브라우저에 저장)
  // lang = 화면 언어 (en이면 손님 이름·계정 언어도 영어)
  betaLogin: async (lang) => {
    const response = await axiosInstance.post('/auth/beta-login', null, { params: lang ? { lang } : undefined });
    return response.data;
  },

  // 베타 손님 → 내 계정: 이메일·비밀번호 정하기 (조합·블록·코인·로그인 그대로) → { data: 내 정보 }
  claim: async (data) => {
    const response = await axiosInstance.post('/auth/claim', data);
    return response.data;
  },

  // 토큰 갱신
  refresh: async (refreshToken) => {
    const response = await axiosInstance.post('/auth/refresh', { refreshToken });
    return response.data;
  },

  // 내 정보 조회
  getMe: async () => {
    const response = await axiosInstance.get('/users/me');
    return response.data;
  },

  // 회원 탈퇴
  deleteMe: async () => {
    const response = await axiosInstance.delete('/users/me');
    return response.data;
  },

  // 프로필 사진 올리기·지우기 (V28, 크리에이터 페이지에 보임) → { data: 내 정보 }
  uploadAvatar: async (file) => {
    const form = new FormData();
    form.append('file', file);
    const response = await axiosInstance.post('/users/me/avatar', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000 });
    return response.data;
  },
  removeAvatar: async () => {
    const response = await axiosInstance.delete('/users/me/avatar');
    return response.data;
  },

  // 내 정보 수정
  updateMe: async (data) => {
    const response = await axiosInstance.put('/users/me', data);
    return response.data;
  },
};

export default authApi;
