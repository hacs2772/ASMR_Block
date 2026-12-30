/** 백엔드 API 응답 타입 (docs/api_specification.md 와 같은 구조) */

/**
 * 분류. code: 'tap.tapping' 같은 분류 코드, groupCode: 대분류(트리거 묶음) 코드 'tap' — 파형 모양과 트리거 필터에 씀
 */
export type Category = {
  id: number;
  name: string;
  code: string | null;
  groupCode: string | null;
  color: string;
  icon: string | null;
  parentId: number | null;
  parentName: string | null;
};
/**
 * 블록 겉면과 영상: coverUrl 사진 → 없으면 그 소리에 어울리는 기본 사진 (lib/glass.ts photoOf). stickers·pattern은 서버에 남아 있지만 화면에서는 안 씀.
 * hasVideo: 같이 보는 영상이 있는지, videoUrl: 480p·소리 없음 (유료는 내 것일 때만)
 */
export type BlockDesign = {
  coverUrl: string | null;
  stickers: string[];
  pattern: 'dots' | 'lines' | 'none';
  hasVideo: boolean;
  videoUrl: string | null;
};
/** 메뉴 트리: 대분류(트리거 묶음) + 소분류 */
export type CategoryGroup = {
  id: number;
  name: string;
  code: string | null;
  color: string;
  icon: string | null;
  description: string | null;
  children: Category[];
};
/** 말소리: NONE 노토킹 / WHISPER 속삭임 / TALK 말하기 */
export type TalkType = 'NONE' | 'WHISPER' | 'TALK';
/** 소리 느낌 태그 (부드러운·바삭한·느린…, 이름은 화면 언어) */
export type Tag = { id: number; code: string; name: string };

/** 상점에 보이는 블록 수: 분류 id · 태그 id → 개수 (JSON 키라서 글자) */
export type ShopCounts = { categories: Record<string, number>; tags: Record<string, number> };

export type User = {
  id: number;
  email: string;
  nickname: string;
  profileImage: string | null;
  language: string;
  role: 'USER' | 'ADMIN';
  createdAt: string;
  /** 크리에이터 소개 (V28): 한 줄 소개 · 링크(3개까지) · 프로필 사진 주소 */
  bio?: string | null;
  links?: string[];
  avatarUrl?: string | null;
  /** 아직 이메일을 정하지 않은 베타 손님 */
  guest?: boolean;
};

export type LoginResponse = { accessToken: string; refreshToken: string; user: User };
/** 베타 손님 계정: 로그인 응답 + 이 기기에 저장해 둘 이메일·비밀번호 */
export type BetaLoginResponse = LoginResponse & { email: string; password: string };

/**
 * 블록. price = 코인 (0 무료). owned = 내 블록함에 있음.
 * fileUrl은 무료이거나 내 것일 때만 (유료 원본 보호), previewUrl은 무료=전체 / 유료=앞 30초
 */
export type Block = {
  id: number;
  title: string;
  description: string | null;
  fileUrl: string | null;
  previewUrl: string | null;
  price: number;
  owned: boolean;
  /** 찜했는지 (V25, 보는 사람 기준. 내 블록함에 들어오면 저절로 빠짐) */
  wished: boolean;
  duration: number;
  talkType: TalkType;
  /** 녹음한 곳 (선택) */
  recordedPlace: string | null;
  design: BlockDesign | null;
  license: 'CC0' | 'CC_BY' | 'OWN' | 'CREATOR';
  attribution: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  category: Category | null;
  tags: Tag[];
  uploader: { id: number; nickname: string };
  playCount: number;
  recentPlays: number | null;
};

export type NotificationType = 'BLOCK_APPROVED' | 'BLOCK_REJECTED' | 'BLOCK_COLLECTED' | 'COMBO_COLLECTED'
  | 'REQUEST_ANSWERED' | 'COIN_WELCOME' | 'COIN_INVITED' | 'COIN_INVITE_FRIEND' | 'NEW_BLOCK' | 'COIN_REFUNDED' | 'COIN_PASS';

/** 알림 한 줄. target = 누르면 갈 곳 (BLOCK 내 크리에이터 페이지의 그 블록 / UPLOADS 내가 올린 블록 / COMBO 그 조합) */
export type NotificationItem = {
  id: number;
  type: NotificationType;
  /** 한국어 문장 (서버). 영어 화면은 title·actor·count로 문장을 새로 만듦 (lib/notifications.ts) */
  message: string;
  /** 블록·조합 이름 */
  title: string | null;
  /** 담은 사람 닉네임 (여러 명이면 마지막 사람) */
  actor: string | null;
  /** 묶인 수 */
  count: number;
  note: string | null;
  /** CREATOR_BLOCK = 그 크리에이터 페이지의 그 블록(요청한 소리), COINS = 내 코인 내역 */
  target: { kind: 'BLOCK' | 'UPLOADS' | 'COMBO' | 'CREATOR_BLOCK' | 'COINS'; id: number | null; creatorId?: number | null } | null;
  read: boolean;
  at: string;
};

/** review = 검수 결과(승인·돌려보냄), collect = 내 블록·조합을 담았을 때, request = 요청한 소리가 올라왔을 때,
 *  follow = 팔로우한 크리에이터가 새 블록을 올렸을 때 (V26) */
export type NotificationSettings = { review: boolean; collect: boolean; request: boolean; follow: boolean };
export type NotificationSummary = { unread: number; settings: NotificationSettings };

/** 크리에이터 페이지 머리 (블록 목록은 catalogApi.blocks({ uploaderId })) */
export type Creator = {
  id: number;
  nickname: string;
  blockCount: number;
  collectorCount: number;
  playCount: number;
  triggers: string[];
  /** triggers와 같은 순서의 트리거 묶음 코드 (영어 화면에서 이름을 사전으로) */
  triggerCodes?: string[];
  since: string;
  /** 보는 사람이 이 크리에이터를 숨겼는지 (그러면 블록 목록은 비어 있음, V20) */
  hidden?: boolean;
  /** 팔로워 수 · 내가 팔로우하는지 · 이 사람 블록에 남은 "팅글 왔어요" 수 (V26) */
  followerCount?: number;
  following?: boolean;
  tingleCount?: number;
  /** 크리에이터 소개 (V28) */
  bio?: string | null;
  links?: string[];
  avatarUrl?: string | null;
};

/** 팔로우한 크리에이터 (내 정보) · 팔로우 결과 (V26) */
export type FollowingCreator = { id: number; nickname: string; blockCount: number; followedAt: string };
export type FollowResult = { following: boolean; followerCount: number };

/** 팅글 찾기 테스트: 트리거 묶음마다 10초 들어 볼 블록 (V26) */
export type TingleTestItem = { code: string; name: string; color: string; icon: string | null; block: Block };

/** 내가 숨긴 크리에이터 (내 정보에서 다시 보기) */
export type HiddenCreator = { id: number; nickname: string; hiddenAt: string };

export type Page<T> = {
  content: T[];
  pageInfo: { page: number; size: number; totalElements: number; totalPages: number; hasNext: boolean };
};

export type LayerRole = 'MAIN' | 'MIX';

/** 트랙에 놓인 블록. duration = 1번 길이, totalDuration = duration x repeat */
export type TrackItem = {
  position: number;
  blockId: number;
  title: string;
  fileUrl: string | null;
  owned: boolean;
  price: number | null;
  duration: number;
  repeat: number;
  startSeconds: number | null;
  /** 소리 위치(-100~100)·크기(%) (V29) */
  pan?: number;
  volume?: number;
  totalDuration: number;
  playable: boolean;
  category: Category | null;
  design: BlockDesign | null;
};

export type Track = {
  role: LayerRole;
  volume: number;
  duration: number;
  items: TrackItem[];
};

/** LOCKED: 남의 조합에 아직 안 산 유료 블록이 있어서 완성본 주소를 안 줌 (조합을 담으면 열림) */
export type RenderStatus = 'NOT_REQUESTED' | 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED' | 'LOCKED';
export type Render = { status: RenderStatus; fileUrl: string | null; duration: number | null; progress: number };

/**
 * 조합 담기 정보 (보는 사람 기준).
 * sourceOwner: 남의 조합을 담아 온 복사본이면 원작자. collectedId: 내가 이미 담았으면 내 복사본 id.
 * lockedCount: 내가 아직 갖지 않은 유료 블록 수 (0이어야 한 번에 담기 가능)
 */
export type CollectInfo = {
  sourcePlaylistId: number | null;
  sourceOwner: { id: number; nickname: string } | null;
  collectCount: number;
  collectedId: number | null;
  /** 보는 사람에게 아직 없는 유료 블록 수 · 다 사는 데 드는 코인 (V16) */
  lockedCount: number;
  lockedPrice: number;
};

/** 나에게 맞는 추천: personalized=false면 아직 취향을 몰라서 요즘 인기로 채운 것 */
export type TasteTrigger = { code: string; name: string };
export type BlockRecommendations = { personalized: boolean; triggers: TasteTrigger[]; blocks: Block[] };
export type ComboRecommendations = { personalized: boolean; triggers: TasteTrigger[]; combos: PlaylistSummary[] };

/** 오늘 밤 조합 안내: AI가 켜졌는지(꺼져도 한 줄은 낱말로), 한 줄 최대 글자, 오늘 남은 AI 횟수(로그인 + AI 켜짐) */
export type TonightInfo = { ai: boolean; maxPromptLength: number; aiLeftToday?: number | null };
export type TriggerShare = { code: string; name: string; percent: number };
/** source = AI · WORDS(한 줄의 낱말) · TASTE(내 취향) · STARTER(기본), note = AI_LIMIT · AI_FAILED · NO_MATCH · null */
export type TonightResult = {
  playlist: PlaylistDetail;
  source: 'AI' | 'WORDS' | 'TASTE' | 'STARTER';
  note: 'AI_LIMIT' | 'AI_FAILED' | 'NO_MATCH' | null;
  main: TriggerShare[];
  layer: TriggerShare[];
};

/** 내 코인 (V16): balance = 쓸 수 있는 전부, paid = 충전한 코인, bonus = 받은 코인(먼저 씀) */
/** debt = 갚을 코인 (스토어에서 환불된 결제의 코인을 이미 썼을 때, 다음에 들어오는 코인으로 먼저 갚음 · V31) */
export type Wallet = { balance: number; paid: number; bonus: number; debt: number };

/**
 * 코인 충전 상품 (인앱결제). enabled=false면 충전 버튼을 숨김, android·ios = 그 스토어가 준비됐는지,
 * subscriptions = 코인 패스(자동 갱신 구독, V32) 상품 (coins = 한 달마다 들어갈 코인)
 */
export type CoinPacks = {
  enabled: boolean;
  android: boolean;
  ios: boolean;
  packs: { productId: string; coins: number }[];
  subscriptions?: { productId: string; coins: number }[];
};

/** 코인 패스 상태 (V32): ACTIVE 갱신 중 · CANCELED 해지함(이번 기간 남음) · GRACE 결제 문제 유예 · ON_HOLD 결제 문제로 멈춤 · PENDING 결제 대기 · EXPIRED 끝남 · REVOKED 환불됨 */
export type SubscriptionStatus = 'ACTIVE' | 'CANCELED' | 'GRACE' | 'ON_HOLD' | 'PENDING' | 'EXPIRED' | 'REVOKED';

/** 내 코인 패스. active = 지금 쓰는 중, expiresAt = 이번 기간이 끝나는 때(UTC), 구독한 적 없으면 status null */
export type CoinSubscription = {
  active: boolean;
  productId: string | null;
  platform: 'android' | 'ios' | null;
  status: SubscriptionStatus | null;
  expiresAt: string | null;
  autoRenew: boolean;
  coins: number;
};

/** coins = 이번에 들어간 코인 (이번 기간 코인을 이미 받았거나 결제 전이면 0) */
export type SubscribeResult = { coins: number; duplicate: boolean; subscription: CoinSubscription; wallet: Wallet };

/** 앱 광고 설정 (구글 AdMob, 로그인 없이). enabled=false면 우리 안내만, test = 구글 시험 광고, 배너 id는 진짜 광고일 때만 */
export type AdsConfig = { enabled: boolean; test: boolean; androidBanner?: string | null; iosBanner?: string | null };

/** 충전 요청: 안드로이드 = purchaseToken, 아이폰 = transactionId */
export type ChargeBody = { platform: 'android' | 'ios'; productId: string; purchaseToken?: string; transactionId?: string };

/** coins = 이번에 들어간 코인 (이미 충전된 결제면 0) */
export type ChargeResult = { coins: number; duplicate: boolean; wallet: Wallet };

/** 코인 내역 한 줄 (amount: + 늘어남 / - 줄어듦) */
export type CoinTransaction = {
  id: number;
  type: 'GRANT' | 'PURCHASE' | 'CHARGE' | 'REFUND' | 'WELCOME' | 'INVITE' | 'DEBT' | 'SUBSCRIPTION';
  amount: number;
  paidAmount: number;
  bonusAmount: number;
  /** 갚을 코인이 바뀐 만큼 (REFUND면 +생김, DEBT면 -갚음) */
  debtAmount: number;
  balanceAfter: number;
  blockId: number | null;
  blockTitle: string | null;
  note: string | null;
  at: string;
};

export type Purchase = { block: Block; wallet: Wallet };

/** 내 판매 수익 (크리에이터) */
export type Earnings = {
  sharePercent: number;
  krwPerCoin: number;
  salesCount: number;
  soldCoins: number;
  bonusSoldCoins: number;
  earnedCoins: number;
  pendingCoins: number;
  pendingKrw: number;
  settledCoins: number;
  recent: { blockId: number; title: string; price: number; paidCoins: number; share: number; at: string }[];
};

export type PlaylistDetail = {
  id: number;
  title: string;
  description: string | null;
  isPublic: boolean;
  playCount: number;
  totalDuration: number;
  /** 얼마나 들을까요? 0 = 한 바퀴만, 그 외 분 */
  listenMinutes: number;
  owner: { id: number; nickname: string };
  main: Track | null;
  mix: Track | null;
  render: Render;
  collect: CollectInfo;
  createdAt: string;
  updatedAt: string;
};

/** 목록에 그릴 나무판의 블록 하나 (분류·겉면 사진·길이만) */
export type PreviewBlock = {
  code: string | null; groupCode: string | null; color: string | null; coverUrl: string | null;
  duration: number; repeat: number; startSeconds: number | null;
};

export type PlaylistSummary = {
  id: number;
  title: string;
  description: string | null;
  isPublic: boolean;
  playCount: number;
  totalDuration: number;
  listenMinutes: number;
  owner: { id: number; nickname: string };
  blockCount: number;
  hasMix: boolean;
  previewColors: string[];
  /** 앞쪽 블록들 (나무판 그림용) */
  preview: { main: PreviewBlock[]; mix: PreviewBlock[] };
  /** 요즘 뜨는 조합에서만: 최근 재생 수 */
  recentPlays: number | null;
  collect: CollectInfo;
  createdAt: string;
};

/** 업로드 규칙 (판매 최대 가격 등) */
/** 구간 고르기용으로 먼저 올린 소리 (올리기 때 draftId로) */
export type UploadDraft = { draftId: string; kind: 'audio' | 'video'; duration: number; peaks: number[]; start?: number; end?: number };

export type UploadPolicy = {
  maxPrice: number; maxFileMb: number; minSeconds: number; maxSeconds: number; extensions: string[];
  maxVideoMb: number; videoExtensions: string[]; maxImageMb: number; imageExtensions: string[]; stickers: string[]; patterns: string[];
};

/** 판매자: 내가 올린 블록 */
export type MyUpload = {
  id: number;
  title: string;
  description: string | null;
  /** 영어 화면에 보이는 제목·소개·녹음한 곳 (선택) */
  titleEn: string | null;
  descriptionEn: string | null;
  recordedPlaceEn: string | null;
  /** 상점에 보이는지 (크리에이터가 내리면 false) */
  listed: boolean;
  fileUrl: string | null;
  duration: number;
  price: number;
  talkType: TalkType;
  recordedPlace: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  /** 관리자가 돌려보낸 이유 (REJECTED일 때만) */
  reviewNote: string | null;
  category: Category | null;
  design: BlockDesign | null;
  /** 담은 사람 수 (나 제외) */
  collectedCount: number;
  playCount: number;
  createdAt: string;
  /** 최근 7일에 새로 담은 사람 · 이 블록이 들어간 남의 조합 (나 제외) */
  newCollects: number;
  usedInCombos: number;
  /** "팅글 왔어요" 표시 수 (V26) */
  tingles?: number;
  /** 소리 느낌 태그 (고치기 화면) */
  tags: Tag[];
};

/** 블록 판매 탭 "내 블록 통계" (GET /me/uploads/stats, 나 제외). plays = 블록을 들은 것 + 내 블록이 든 조합을 튼 것 */
export type CreatorMyStats = {
  listedBlocks: number;
  pendingBlocks: number;
  collectors: number;
  usedInCombos: number;
  collects14d: number;
  plays14d: number;
  /** 최근 14일 (오래된 날부터, 마지막 = 오늘) */
  days: { date: string; collects: number; plays: number }[];
  /** "팅글 왔어요" 표시 수 · 팔로워 수 (V26) */
  tingles?: number;
  followers?: number;
};

/** 내가 올린 블록 고치기: 보낸 것만 바뀜, 빈 글자면 지움. 돌려보낸 블록이면 다시 검수 대기 */
export type UploadEditRequest = {
  title?: string;
  description?: string;
  recordedPlace?: string;
  titleEn?: string;
  descriptionEn?: string;
  recordedPlaceEn?: string;
  talkType?: TalkType;
  price?: number;
  listed?: boolean;
  /** 소리 느낌 태그 id (보내면 통째로 바꿈, 빈 목록 = 모두 뺌) */
  tagIds?: number[];
};

/** pan: 소리 위치 -100 왼쪽 ~ 0 가운데 ~ 100 오른쪽, volume: 이 블록만의 크기 10~150% (V29, 생략하면 0·100) */
export type ItemRequest = { blockId: number; repeat: number; startSeconds?: number; pan?: number; volume?: number };
export type TrackRequest = { volume: number; items: ItemRequest[] };
export type PlaylistSaveRequest = {
  title: string;
  description?: string | null;
  isPublic: boolean;
  main: TrackRequest;
  mix: TrackRequest | null;
  listenMinutes: number;
};

/** 잠 기록 (V18): 그 밤에 틀었던 조합 (minutes = 넘은 듣기 단계, 틀기만 했으면 0) */
export type SleepCombo = { id: number; title: string; minutes: number };
export type SleepPending = { night: string; combos: SleepCombo[] };
/** rating: 3 잘 잤어요 · 2 그저 그래요 · 1 못 잤어요 · 0 건너뜀 · null 아직 */
export type SleepNight = { night: string; rating: number | null; minutes: number; combos: SleepCombo[] };
/** 잘 잤던 조합 다시 듣기: 조합 요약 + 잘 잔 밤 수 + 마지막으로 잘 잔 밤 */
export type GoodCombo = { combo: PlaylistSummary; goodNights: number; lastNight: string };
/**
 * 이번 주(최근 7밤) 잠 리포트 + 지난주(그 앞 7밤): rated = 답한 밤(건너뜀 빼고) · good = 잘 잔 밤 ·
 * playedNights = 조합을 튼 밤 · minutes = 들은 시간(넘은 단계의 합, 대략) · best = 이번 주 가장 잘 잔 조합
 */
export type SleepReport = {
  rated: number; good: number; playedNights: number; minutes: number;
  prevRated: number; prevGood: number; prevPlayedNights: number; best: GoodCombo | null;
};
export type SleepWeek = { nights: SleepNight[]; goodTriggers: TasteTrigger[]; report: SleepReport };

/** 듣고 싶은 소리 요청 (V23). votes = "나도" 수(쓴 사람 포함), answers = 답한 블록 최근 3개 */
export type SoundRequest = {
  id: number;
  text: string;
  category: { id: number; code: string; name: string; color: string } | null;
  votes: number;
  voted: boolean;
  mine: boolean;
  authorId: number;
  authorNickname: string;
  answerCount: number;
  answers: { blockId: number; title: string; uploaderId: number; uploaderNickname: string }[];
  at: string;
};
export type SoundRequestSort = 'popular' | 'latest' | 'answered';

/** 친구 초대 + 환영 코인 (V24) */
export type InviteInfo = {
  code: string;
  bonus: number;
  max: number;
  invited: number;
  rewarded: number;
  welcomeBonus: number;
  welcomeReceived: boolean;
  invitedBy: { id: number; nickname: string; rewarded: boolean } | null;
  canRedeem: boolean;
  redeemDays: number;
};
