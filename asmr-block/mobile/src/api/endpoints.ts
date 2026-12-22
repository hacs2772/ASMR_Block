import { api } from './client';
import type { AppVersionInfo } from '@/lib/appVersion';
import type {
  Tag,
  AdsConfig,
  BlockRecommendations,
  CoinTransaction,
  ComboRecommendations,
  Creator,
  CreatorMyStats,
  Earnings,
  GoodCombo,
  HiddenCreator,
  FollowingCreator,
  FollowResult,
  TingleTestItem,
  Purchase,
  Wallet,
  NotificationItem,
  NotificationSettings,
  NotificationSummary,
  BetaLoginResponse,
  Block,
  CategoryGroup,
  LoginResponse,
  MyUpload,
  Page,
  UploadDraft,
  PlaylistDetail,
  PlaylistSaveRequest,
  PlaylistSummary,
  Render,
  Sticker,
  TalkType,
  TonightInfo,
  TonightResult,
  SleepNight,
  SleepPending,
  SleepWeek,
  UploadEditRequest,
  UploadPolicy,
  User,
  ShopCounts,
  SoundRequest,
  SoundRequestSort,
  InviteInfo,
  CoinPacks,
  ChargeBody,
  ChargeResult,
  CoinSubscription,
  SubscribeResult,
} from './types';

const query = (params: Record<string, string | number | boolean | undefined | null>) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return entries.length ? '?' + entries.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&') : '';
};

export const authApi = {
  login: (email: string, password: string) =>
    api<LoginResponse>('/auth/login', { method: 'POST', body: { email, password } }),
  /** language = 화면 언어 (나중에 알림·메일을 이 언어로) */
  signup: (email: string, password: string, nickname: string, language?: string) =>
    api<User>('/auth/signup', { method: 'POST', body: { email, password, nickname, ...(language ? { language } : {}) } }),
  logout: (refreshToken: string) =>
    api<void>('/auth/logout', { method: 'POST', body: { refreshToken } }),
  /** 베타 기간만: "베타로 바로 시작"을 쓸 수 있는지 */
  betaStatus: () => api<{ quickLogin: boolean }>('/auth/beta'),
  /** 베타 기간만: 가입 없이 손님 계정을 만들어 바로 로그인 (lang=en이면 손님 이름 "Guest1234"·계정 언어 en) */
  betaLogin: (lang?: string) => api<BetaLoginResponse>(`/auth/beta-login${lang ? `?lang=${lang}` : ''}`, { method: 'POST' }),
};

export const userApi = {
  me: () => api<User>('/users/me'),
  update: (data: Partial<Pick<User, 'nickname' | 'language' | 'bio' | 'links'>>) =>
    api<User>('/users/me', { method: 'PUT', body: data }),
  /** 프로필 사진 (가운데를 네모로 잘라 256px, V28) */
  uploadAvatar: (form: FormData) => api<User>('/users/me/avatar', { method: 'POST', body: form }),
  removeAvatar: () => api<User>('/users/me/avatar', { method: 'DELETE' }),
  deleteMe: () => api<void>('/users/me', { method: 'DELETE' }),
};

export const catalogApi = {
  /** 메뉴 트리 (대분류 > 소분류) */
  categories: () => api<CategoryGroup[]>('/categories'),
  /** 소리 느낌 태그 (부드러운·바삭한·느린…) */
  tags: () => api<Tag[]>('/tags'),
  /** 상점에 보이는 블록 수 (분류·태그 id → 개수, 0개는 빠짐, 대분류는 하위 합) */
  shopCounts: () => api<ShopCounts>('/blocks/shop-counts'),
  /** 요즘 뜨는 소리 (최근 7일 재생 많은 순) */
  trending: (size = 10) => api<Block[]>('/blocks/trending' + query({ size })),
  blocks: (params: {
    categoryId?: number | null;
    free?: boolean;
    talkType?: TalkType | null;
    /** 소리 느낌 태그 하나로 찾기 */
    tagIds?: number | null;
    keyword?: string;
    /** 이 크리에이터가 올린 블록만 */
    uploaderId?: number;
    sort?: 'latest' | 'popular';
    page?: number;
    size?: number;
  } = {}) =>
    api<Page<Block>>('/blocks' + query({ size: 50, ...params })),
  block: (id: number) => api<Block>(`/blocks/${id}`),
  /** 크리에이터 머리: 닉네임 · 블록 수 · 담은 사람 · 들은 횟수 · 많이 올린 트리거 */
  creator: (id: number) => api<Creator>(`/creators/${id}`),
  /** 비슷한 소리: 같은 소분류 > 같은 묶음 > 겹치는 소리 느낌 태그 (상점에 있는 것만) */
  similar: (id: number, size = 8) => api<Block[]>(`/blocks/${id}/similar` + query({ size })),
};

/** 블록 겉면 스티커 그림 (로그인 없이, 숨긴 것 포함) */
export const stickerApi = {
  /** lang=ko: name은 늘 한국어 원래 이름, 영어는 nameEn (화면에서 stickerName으로 고름) */
  list: () => api<Sticker[]>('/stickers?lang=ko'),
};

/** 의견 보내기 (로그인 없이도 됨, 같은 사람은 10분에 5번까지) */
export const feedbackApi = {
  send: (body: { message: string; contact?: string | null; page?: string }) =>
    api<null>('/feedback', { method: 'POST', body: { client: 'app', ...body } }),
};

/** 내 알림함: 검수 결과 · 담김 소식 (끄면 아예 안 만듦) */
export const notificationApi = {
  summary: () => api<NotificationSummary>('/me/notifications/summary'),
  list: (page = 0) => api<Page<NotificationItem>>('/me/notifications' + query({ page, size: 30 })),
  /** ids가 없으면 전부 읽음 */
  read: (ids?: number[]) => api<NotificationSummary>('/me/notifications/read', { method: 'POST', body: { ids: ids ?? [] } }),
  settings: (settings: NotificationSettings) => api<NotificationSummary>('/me/notifications/settings', { method: 'PUT', body: settings }),
};

/** 휴대폰 알림 (V30): 이 기기의 Expo 푸시 토큰 올리기·지우기 (lib/pushNotice.ts) */
export const pushApi = {
  register: (token: string, platform: 'ios' | 'android') =>
    api<null>('/me/push-token', { method: 'PUT', body: { token, platform } }),
  unregister: (token: string) => api<null>('/me/push-token' + query({ token }), { method: 'DELETE' }),
};

export type ReportTargetType = 'BLOCK' | 'PLAYLIST' | 'USER' | 'REQUEST';
/** COPYRIGHT 저작권 / OFFENSIVE 불쾌함 / SPAM 광고·도배 / OTHER 기타 */
export type ReportReason = 'COPYRIGHT' | 'OFFENSIVE' | 'SPAM' | 'OTHER';

/** 신고하기 (로그인 없이도 됨). 관리자가 웹 관리자 페이지에서 보고 숨김 */
export const reportApi = {
  send: (body: { targetType: ReportTargetType; targetId: number; reason: ReportReason; detail?: string | null }) =>
    api<null>('/reports', { method: 'POST', body }),
};

/** 판매자: ASMR 업로드 */
export const sellerApi = {
  policy: () => api<UploadPolicy>('/blocks/upload-policy'),
  /** form: file, title, categoryId, license(OWN), price, talkType, recordedPlace, description, tagIds(여러 번) */
  upload: (form: FormData) => api<Block>('/blocks', { method: 'POST', body: form }),
  mine: () => api<Page<MyUpload>>('/me/uploads?size=100'),
  /** 내 블록 통계: 합계 + 최근 14일 하루하루 (나 제외) */
  stats: () => api<CreatorMyStats>('/me/uploads/stats'),
  /** 올린 블록 고치기 (보낸 것만 바뀜, listed=false 상점에서 내리기) */
  update: (id: number, body: UploadEditRequest) => api<MyUpload>(`/me/uploads/${id}`, { method: 'PATCH', body }),
  /** 구간 고르기: 소리 파일이나 영상(kind=video, form의 file)을 먼저 올려 길이·파형을 받음 → 올리기 때 draftId + trimStart/trimEnd */
  draft: (form: FormData, kind: 'audio' | 'video' = 'audio') =>
    api<UploadDraft>(`/blocks/upload-drafts?kind=${kind}`, { method: 'POST', body: form }),
};

/** 나에게 맞는 추천 (로그인 필요): 내 취향 트리거로 고른 블록·조합, 기록이 적으면 요즘 인기로 채움 */
export const recommendApi = {
  blocks: (size = 12) => api<BlockRecommendations>('/me/recommendations/blocks' + query({ size })),
  combos: (size = 12) => api<ComboRecommendations>('/me/recommendations/combos' + query({ size })),
};

/** 크리에이터 숨기기 (사용자 차단, 로그인 필요, 웹 hiddenApi와 같음): 숨긴 사람의 블록·공개 조합은 나에게 목록에서 안 보임 */
export const hiddenApi = {
  list: () => api<HiddenCreator[]>('/me/hidden-creators'),
  hide: (creatorId: number) => api<void>(`/me/hidden-creators/${creatorId}`, { method: 'PUT' }),
  unhide: (creatorId: number) => api<void>(`/me/hidden-creators/${creatorId}`, { method: 'DELETE' }),
};

/** 크리에이터 팔로우 (V26, 웹 followApi와 같음): 새 블록이 승인되면 알림 */
export const followApi = {
  list: () => api<FollowingCreator[]>('/me/following'),
  follow: (creatorId: number) => api<FollowResult>(`/me/following/${creatorId}`, { method: 'PUT' }),
  unfollow: (creatorId: number) => api<FollowResult>(`/me/following/${creatorId}`, { method: 'DELETE' }),
};

/** 팅글 (V26, 웹 tingleApi와 같음): 팅글 찾기 테스트(보기는 로그인 없이도) · 답 저장 · 듣다가 "팅글 왔어요" */
export const tingleApi = {
  test: () => api<TingleTestItem[]>('/tingle-test'),
  saveTest: (answers: { code: string; score: number }[]) =>
    api<{ liked: string[] }>('/me/tingle-test', { method: 'PUT', body: { answers } }),
  mark: (blockIds: number[], playlistId?: number) =>
    api<{ marked: number[] }>('/me/tingles', { method: 'POST', body: { blockIds, playlistId } }),
  unmark: (blockIds: number[]) => api<void>(`/me/tingles?blockIds=${blockIds.join(',')}`, { method: 'DELETE' }),
};

/** 잠 기록 (로그인 필요, 웹 sleepApi와 같음): 어젯밤 물어보기 · 답 남기기(0 = 건너뛰기) · 최근 7일 */
export const sleepApi = {
  pending: () => api<SleepPending | null>('/me/sleep/pending'),
  rate: (night: string, rating: number) => api<SleepNight>(`/me/sleep/nights/${night}`, { method: 'PUT', body: { rating } }),
  week: () => api<SleepWeek>('/me/sleep/week'),
  /** 잘 잤던 날 들은 조합 (최근 30일, 최대 3개) */
  goodCombos: () => api<GoodCombo[]>('/me/sleep/good-combos'),
};

/**
 * 오늘 밤 조합: 한 줄(선택) → AI(켜져 있으면) 또는 낱말·내 취향으로 두 줄 조합을 쌓고 완성본까지 시작 (웹 tonightApi와 같음)
 */
export const tonightApi = {
  info: () => api<TonightInfo>('/playlists/tonight'),
  make: (prompt: string, listenMinutes = 60) =>
    api<TonightResult>('/playlists/tonight', { method: 'POST', body: { ...(prompt.trim() ? { prompt: prompt.trim() } : {}), listenMinutes } }),
};

/** 코인 (V16): 내 코인·내역, 유료 블록 사기, 내 판매 수익 */
export const coinApi = {
  wallet: () => api<Wallet>('/me/wallet'),
  transactions: (page = 0, size = 50) => api<Page<CoinTransaction>>('/me/wallet/transactions' + query({ page, size })),
  purchase: (blockId: number, price: number) => api<Purchase>(`/blocks/${blockId}/purchase?price=${price}`, { method: 'POST' }),
  earnings: () => api<Earnings>('/me/earnings'),
  /** 충전 상품 (로그인 없이, 서버에서 열어야 보임) */
  packs: () => api<CoinPacks>('/coins/packs'),
  /** 스토어 결제를 서버가 확인하고 충전 (같은 결제는 한 번만) */
  charge: (body: ChargeBody) => api<ChargeResult>('/me/coins/charge', { method: 'POST', body }),
  /** 코인 패스: 스토어 구독을 서버가 확인하고 이번 달 코인 (같은 기간은 한 번만, 모양은 충전과 같음) */
  subscribe: (body: ChargeBody) => api<SubscribeResult>('/me/coins/subscribe', { method: 'POST', body }),
  /** 내 코인 패스 (구독 중인지 · 다음 갱신 날짜) */
  subscription: () => api<CoinSubscription>('/me/subscription'),
};

/** 앱 버전 안내 (로그인 없이, 관리자 페이지에서 정함) */
export const appApi = {
  version: () => api<AppVersionInfo>('/app/version'),
};

/** 앱 광고 (구글 AdMob): 서버가 켰는지·광고 단위 id (로그인 없이) */
export const adsApi = {
  config: () => api<AdsConfig>('/ads/config'),
};

/** 내 블록함: 상점에서 담은 블록 (편집기에는 이것만 보임) */
/** 블록 찜하기 (V25): 내 블록함에 들어오면 저절로 빠짐 */
export const wishApi = {
  list: () => api<Block[]>('/me/wishlist'),
  add: (blockId: number) => api<void>(`/me/wishlist/${blockId}`, { method: 'PUT' }),
  remove: (blockId: number) => api<void>(`/me/wishlist/${blockId}`, { method: 'DELETE' }),
};

/** 듣고 싶은 소리 요청판 (V23). 크리에이터는 올릴 때 requestId로 답함 */
export const requestApi = {
  list: (sort: SoundRequestSort = 'popular', page = 0, size = 20) =>
    api<Page<SoundRequest>>('/sound-requests' + query({ sort, page, size })),
  get: (id: number) => api<SoundRequest>(`/sound-requests/${id}`),
  create: (text: string, categoryId?: number | null) =>
    api<SoundRequest>('/sound-requests', { method: 'POST', body: { text, categoryId: categoryId ?? null } }),
  vote: (id: number) => api<{ id: number; votes: number; voted: boolean }>(`/sound-requests/${id}/vote`, { method: 'PUT' }),
  unvote: (id: number) => api<{ id: number; votes: number; voted: boolean }>(`/sound-requests/${id}/vote`, { method: 'DELETE' }),
  remove: (id: number) => api<void>(`/sound-requests/${id}`, { method: 'DELETE' }),
};

/** 친구 초대 + 환영 코인 (V24) */
export const inviteApi = {
  mine: () => api<InviteInfo>('/me/invite'),
  redeem: (code: string) => api<InviteInfo>('/me/invite/redeem', { method: 'POST', body: { code } }),
};

export const libraryApi = {
  mine: () => api<Block[]>('/me/blocks'),
  /** 무료 블록 담기 (유료는 402 PURCHASE_REQUIRED → coinApi.purchase로 사기) */
  add: (blockId: number) => api<Block>(`/me/blocks/${blockId}`, { method: 'POST' }),
  remove: (blockId: number) => api<void>(`/me/blocks/${blockId}`, { method: 'DELETE' }),
};

export const playlistApi = {
  mine: () => api<Page<PlaylistSummary>>('/playlists?size=100'),
  public: (sort: 'latest' | 'popular' = 'latest') =>
    api<Page<PlaylistSummary>>('/playlists/public' + query({ sort, size: 50 })),
  /** 요즘 뜨는 조합 (최근 7일 재생 많은 순) */
  trending: (size = 5) => api<PlaylistSummary[]>('/playlists/trending' + query({ size })),
  get: (id: number) => api<PlaylistDetail>(`/playlists/${id}`),
  create: (data: PlaylistSaveRequest) => api<PlaylistDetail>('/playlists', { method: 'POST', body: data }),
  /** 공개·비공개만 바꾸기 (공유하기 전에 공개로) */
  setPublic: (id: number, isPublic: boolean) =>
    api<PlaylistDetail>(`/playlists/${id}/visibility`, { method: 'PATCH', body: { isPublic } }),
  update: (id: number, data: PlaylistSaveRequest) =>
    api<PlaylistDetail>(`/playlists/${id}`, { method: 'PUT', body: data }),
  remove: (id: number) => api<void>(`/playlists/${id}`, { method: 'DELETE' }),
  recordPlay: (id: number) => api<{ playCount: number; counted: boolean }>(`/playlists/${id}/play`, { method: 'POST' }),
  /** 오래 들음 (10분 넘게 재생하면 한 번) → 관리자 통계 */
  listened: (id: number, minutes: number) => api<{ counted: boolean }>(`/playlists/${id}/listened`, { method: 'POST', body: { minutes } }),
  /** 조합 한 번에 담기: 블록은 내 블록함에, 조합은 내 조합(비공개)으로 복사 → 복사본 상세 */
  /** buy=true: 아직 없는 유료 블록을 코인으로 한 번에 사고 담음 (모자라면 402 NOT_ENOUGH_COINS) */
  collect: (id: number, buy = false, price = 0) =>
    api<PlaylistDetail>(`/playlists/${id}/collect${buy ? `?buy=true&price=${price}` : ''}`, { method: 'POST' }),
  /** 첫 조합 바로 만들기: 트리거 묶음 코드(tap·rain…) → 무료 블록 담기 + 조합 + 완성본 시작. title = 영어 화면이면 영어 이름 (없으면 서버가 한국어 이름) */
  quickStart: (triggers: string[], listenMinutes = 60, title?: string) =>
    api<PlaylistDetail>('/playlists/quick-start', { method: 'POST', body: { triggers, listenMinutes, ...(title ? { title } : {}) } }),
  requestRender: (id: number) => api<Render>(`/playlists/${id}/render`, { method: 'POST' }),
  render: (id: number) => api<Render>(`/playlists/${id}/render`),
};
