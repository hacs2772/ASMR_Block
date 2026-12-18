package com.asmrblock.notification;

/**
 * 알림 종류와 묶음. REVIEW = 검수 결과 (끄기: notify_review), COLLECT = 담김 소식 (notify_collect),
 * REQUEST = 요청한 소리가 올라옴 (notify_request, V23), COIN = 환영·초대 코인·환불로 빠진 코인·코인 패스 (끌 수 없음, V24·V31·V32),
 * FOLLOW = 팔로우한 크리에이터의 새 블록 (notify_follow, V26)
 */
public enum NotificationType {
    BLOCK_APPROVED(Group.REVIEW),
    BLOCK_REJECTED(Group.REVIEW),
    BLOCK_COLLECTED(Group.COLLECT),
    COMBO_COLLECTED(Group.COLLECT),
    REQUEST_ANSWERED(Group.REQUEST),
    COIN_WELCOME(Group.COIN),
    COIN_INVITED(Group.COIN),
    COIN_INVITE_FRIEND(Group.COIN),
    NEW_BLOCK(Group.FOLLOW),
    COIN_REFUNDED(Group.COIN),
    COIN_PASS(Group.COIN);

    public enum Group { REVIEW, COLLECT, REQUEST, COIN, FOLLOW }

    private final Group group;

    NotificationType(Group group) {
        this.group = group;
    }

    public Group group() {
        return group;
    }
}
