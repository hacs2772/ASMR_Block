package com.asmrblock.coin;

/**
 * 코인 내역 종류: GRANT 관리자가 줌·회수 / PURCHASE 블록 구매 / CHARGE 충전(스토어 결제) / REFUND 환불 /
 * WELCOME 첫 조합 환영 코인 / INVITE 친구 초대 코인 (V24, 둘 다 받은 코인) /
 * DEBT 들어온 코인으로 갚을 코인을 갚음 (V31, 환불은 REFUND) /
 * SUBSCRIPTION 코인 패스(구독) 기간마다 들어온 충전 코인 (V32, 환불은 CHARGE와 같이)
 */
public enum CoinTransactionType {
    GRANT, PURCHASE, CHARGE, REFUND, WELCOME, INVITE, DEBT, SUBSCRIPTION
}
