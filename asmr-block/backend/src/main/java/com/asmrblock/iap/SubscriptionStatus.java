package com.asmrblock.iap;

/**
 * 코인 패스 구독 상태 (coin_subscription.status, V32).
 * ACTIVE 갱신 중 · CANCELED 해지함(이번 기간 끝까지는 씀) · GRACE 결제 문제 유예(쓸 수는 있음) · ON_HOLD 결제 문제로 멈춤 ·
 * PENDING 결제 대기(편의점 결제 등) · EXPIRED 끝남 · REVOKED 환불·취소됨
 */
public enum SubscriptionStatus {
    ACTIVE, CANCELED, GRACE, ON_HOLD, PENDING, EXPIRED, REVOKED;

    /** 이 기간 돈이 결제된 상태 → 기간 코인을 줄 수 있음 */
    public boolean paid() {
        return this == ACTIVE || this == CANCELED;
    }

    /** 구독을 쓰고 있는 상태 (화면에 "구독 중") */
    public boolean current() {
        return this == ACTIVE || this == CANCELED || this == GRACE;
    }

    /** 서버가 계속 스토어에 물어봐야 하는 상태 (끝난 구독은 안 물어봄) */
    public boolean watched() {
        return this != EXPIRED && this != REVOKED;
    }
}
