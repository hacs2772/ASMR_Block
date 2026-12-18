package com.asmrblock.notification;

import com.asmrblock.block.Block;
import com.asmrblock.common.ApiException;
import com.asmrblock.common.PageQuery;
import com.asmrblock.common.PageResponse;
import com.asmrblock.i18n.Lang;
import com.asmrblock.i18n.Messages;
import com.asmrblock.notification.NotificationDtos.NotificationResponse;
import com.asmrblock.notification.NotificationDtos.NotificationSummary;
import com.asmrblock.notification.NotificationDtos.Settings;
import com.asmrblock.notification.NotificationDtos.Target;
import com.asmrblock.playlist.Playlist;
import com.asmrblock.user.User;
import com.asmrblock.user.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneOffset;
import java.util.List;
import java.util.Objects;

/**
 * 알림함: 크리에이터에게 검수 결과(승인·돌려보냄)와 담김 소식(내 블록·조합을 담음),
 * 듣는 사람에게 요청한 소리가 올라온 소식(V23), 환영·초대 코인(V24), 팔로우한 크리에이터의 새 블록(V26).
 * 받는 사람이 그 종류를 꺼 두었으면 아예 만들지 않음. 담김 소식은 읽기 전까지 한 줄로 묶음. 90일 지난 알림은 매일 지움
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationService {

    static final int KEEP_DAYS = 90;

    private final NotificationMapper notificationMapper;
    private final UserMapper userMapper;

    // ---------- 만들기 (다른 기능에서 부름) ----------

    /** 관리자가 블록을 승인·돌려보냄 (같은 상태로 다시 바꾸면 부르지 않음) */
    @Transactional
    public void blockReviewed(Block block, boolean approved, String note) {
        if (block.getUploaderId() == null || !wants(block.getUploaderId(), NotificationType.BLOCK_APPROVED)) {
            return;
        }
        Notification n = new Notification();
        n.setUserId(block.getUploaderId());
        n.setType(approved ? NotificationType.BLOCK_APPROVED : NotificationType.BLOCK_REJECTED);
        n.setBlockId(block.getId());
        n.setTitle(cut(block.getTitle(), 200));
        n.setNote(approved ? null : cut(note, 300));
        notificationMapper.insert(n);
    }

    /** 다른 사람이 내 블록을 블록함에 담음 (상점의 "블록 담기"로 새로 담았을 때만) */
    @Transactional
    public void blockCollected(Block block, Long collectorId) {
        Long owner = block.getUploaderId();
        if (owner == null || Objects.equals(owner, collectorId)) {
            return;
        }
        collected(owner, NotificationType.BLOCK_COLLECTED, block.getId(), null, block.getTitle(), collectorId);
    }

    /** 다른 사람이 내 공개 조합을 한 번에 담아 감 */
    @Transactional
    public void comboCollected(Playlist source, Long collectorId) {
        Long owner = source.getUserId();
        if (owner == null || Objects.equals(owner, collectorId)) {
            return;
        }
        collected(owner, NotificationType.COMBO_COLLECTED, null, source.getId(), source.getTitle(), collectorId);
    }

    private void collected(Long owner, NotificationType type, Long blockId, Long playlistId, String title, Long collectorId) {
        if (!wants(owner, type)) {
            return;
        }
        String actor = userMapper.findById(collectorId).map(User::getNickname).orElse(null);
        String t = cut(title, 200);
        if (notificationMapper.bumpUnread(owner, type, blockId, playlistId, actor, t) > 0) {
            return;
        }
        Notification n = new Notification();
        n.setUserId(owner);
        n.setType(type);
        n.setBlockId(blockId);
        n.setPlaylistId(playlistId);
        n.setTitle(t);
        n.setActorNickname(actor);
        notificationMapper.insert(n);
    }

    /**
     * 요청에 답한 블록이 승인됨 (V23): 그 요청에 "나도"를 누른 사람(쓴 사람 포함)에게.
     * 올린 사람 본인·요청 소식을 끈 사람은 빼고, 같은 블록으로는 한 번만
     */
    @Transactional
    public void requestAnswered(Block block) {
        if (block.getRequestId() == null || block.getUploaderId() == null) {
            return;
        }
        String actor = block.getUploaderNickname() != null ? block.getUploaderNickname()
                : userMapper.findById(block.getUploaderId()).map(User::getNickname).orElse(null);
        notificationMapper.insertRequestAnswered(block.getRequestId(), block.getId(), block.getUploaderId(),
                cut(block.getTitle(), 200), actor);
    }

    /**
     * 팔로우한 크리에이터의 블록이 처음 승인됨 (V26): 팔로워에게 한 번에.
     * 새 블록 소식을 끈 사람·그 크리에이터를 숨긴 사람·같은 블록으로 이미 알림(요청 답변 포함)을 받은 사람은 빼고
     */
    @Transactional
    public void newBlockFromFollowed(Block block) {
        if (block.getUploaderId() == null || Boolean.FALSE.equals(block.getIsListed())) {
            return;
        }
        String actor = block.getUploaderNickname() != null ? block.getUploaderNickname()
                : userMapper.findById(block.getUploaderId()).map(User::getNickname).orElse(null);
        notificationMapper.insertNewBlock(block.getUploaderId(), block.getId(), cut(block.getTitle(), 200), actor);
    }

    /**
     * 코인을 받음 (V24, 끌 수 없음): COIN_WELCOME 처음 조합을 만들어서 환영 · COIN_INVITED 초대받아서 · COIN_INVITE_FRIEND 내가 초대한 친구 덕분에.
     * title = 받은 코인 수(글자), actor = 초대한 사람 / 초대받은 친구
     */
    @Transactional
    public void coinsReceived(Long userId, NotificationType type, int coins, String actorNickname) {
        Notification n = new Notification();
        n.setUserId(userId);
        n.setType(type);
        n.setTitle(String.valueOf(coins));
        n.setActorNickname(actorNickname);
        notificationMapper.insert(n);
    }

    /** 스토어에서 환불된 충전이라 코인을 뺌 (V31, 끌 수 없음). title = 환불된 코인 수(글자) */
    @Transactional
    public void coinsRefunded(Long userId, int coins) {
        coinsReceived(userId, NotificationType.COIN_REFUNDED, coins, null);
    }

    /** 코인 패스(구독)가 갱신돼서 이번 달 코인이 들어옴 (V32, 끌 수 없음). title = 들어온 코인 수(글자) */
    @Transactional
    public void coinPassRenewed(Long userId, int coins) {
        coinsReceived(userId, NotificationType.COIN_PASS, coins, null);
    }

    private boolean wants(Long userId, NotificationType type) {
        NotifySettings s = notificationMapper.findSettings(userId);
        if (s == null) {
            return false;
        }
        return switch (type.group()) {
            case REVIEW -> s.isNotifyReview();
            case COLLECT -> s.isNotifyCollect();
            case REQUEST -> s.isNotifyRequest();
            case FOLLOW -> s.isNotifyFollow();
            case COIN -> true;
        };
    }

    // ---------- 내 알림함 ----------

    @Transactional(readOnly = true)
    public PageResponse<NotificationResponse> list(Long userId, PageQuery page) {
        List<NotificationResponse> items = notificationMapper.findByUser(userId, page.offset(), page.size()).stream()
                .map(NotificationService::toResponse).toList();
        return PageResponse.of(items, page, notificationMapper.countByUser(userId));
    }

    @Transactional(readOnly = true)
    public NotificationSummary summary(Long userId) {
        return new NotificationSummary(notificationMapper.countUnread(userId), settings(userId));
    }

    /** 읽음 표시 (ids가 비었으면 전부) */
    @Transactional
    public NotificationSummary markRead(Long userId, List<Long> ids) {
        notificationMapper.markRead(userId, ids == null || ids.isEmpty() ? null : ids);
        return summary(userId);
    }

    @Transactional
    public NotificationSummary updateSettings(Long userId, Settings settings) {
        settings(userId); // 없는 사람이면 404
        notificationMapper.updateSettings(userId, settings.review(), settings.collect(), settings.request(), settings.follow());
        return summary(userId);
    }

    private Settings settings(Long userId) {
        NotifySettings s = notificationMapper.findSettings(userId);
        if (s == null) {
            throw ApiException.notFound("사용자를 찾을 수 없어요.");
        }
        return new Settings(s.isNotifyReview(), s.isNotifyCollect(), s.isNotifyRequest(), s.isNotifyFollow());
    }

    /** 오래된 알림 정리 (매일 새벽 4시 50분, 한국 시간) */
    @Scheduled(cron = "0 50 4 * * *", zone = "Asia/Seoul")
    @Transactional
    public void purgeOld() {
        int deleted = notificationMapper.deleteOlderThanDays(KEEP_DAYS);
        if (deleted > 0) {
            log.info("{}일 지난 알림 {}개를 지웠어요", KEEP_DAYS, deleted);
        }
    }

    public static NotificationResponse toResponse(Notification n) {
        String title = "‘" + n.getTitle() + "’";
        String actor = n.getActorNickname() == null ? null : "@" + n.getActorNickname() + "님";
        String people = n.getCount() > 1
                ? (actor == null ? n.getCount() + "명이" : actor + " 외 " + (n.getCount() - 1) + "명이")
                : (actor == null ? "누군가" : actor + "이");
        String message = Lang.english() ? englishMessage(n, title) : switch (n.getType()) {
            case BLOCK_APPROVED -> title + " 블록이 승인돼서 블록 상점에 올라갔어요";
            case BLOCK_REJECTED -> title + " 블록을 돌려보냈어요";
            case BLOCK_COLLECTED -> people + " " + title + " 블록을 담았어요";
            case COMBO_COLLECTED -> people + " " + title + " 조합을 담아 갔어요";
            case REQUEST_ANSWERED -> (actor == null ? "요청한 소리가 올라왔어요: " : actor + "이 요청한 소리를 올렸어요: ") + title;
            case COIN_WELCOME -> "조합을 만들어서 환영 코인 " + n.getTitle() + "개를 받았어요";
            case COIN_INVITED -> (actor == null ? "초대" : actor + "의 초대") + "로 코인 " + n.getTitle() + "개를 받았어요";
            case COIN_INVITE_FRIEND -> (actor == null ? "친구" : actor) + "이 초대로 들어와서 코인 " + n.getTitle() + "개를 받았어요";
            case NEW_BLOCK -> (actor == null ? "팔로우한 크리에이터가 새 블록을 올렸어요: " : actor + "이 새 블록을 올렸어요: ") + title;
            case COIN_REFUNDED -> "스토어에서 환불된 결제라 코인 " + n.getTitle() + "개가 빠졌어요";
            case COIN_PASS -> "코인 패스가 갱신돼서 코인 " + n.getTitle() + "개가 들어왔어요";
        };
        Target target = switch (n.getType()) {
            case BLOCK_APPROVED, BLOCK_COLLECTED -> n.getBlockId() == null ? new Target("UPLOADS", null) : new Target("BLOCK", n.getBlockId());
            case BLOCK_REJECTED -> new Target("UPLOADS", n.getBlockId());
            case COMBO_COLLECTED -> n.getPlaylistId() == null ? null : new Target("COMBO", n.getPlaylistId());
            case REQUEST_ANSWERED, NEW_BLOCK -> n.getBlockId() == null || n.getBlockOwnerId() == null ? null
                    : new Target("CREATOR_BLOCK", n.getBlockId(), n.getBlockOwnerId());
            case COIN_WELCOME, COIN_INVITED, COIN_INVITE_FRIEND, COIN_REFUNDED, COIN_PASS -> new Target("COINS", null);
        };
        // 돌려보낸 이유도 서버가 적은 문장("신고로 내려졌어요: …")이면 영어로
        return new NotificationResponse(n.getId(), n.getType(), message, Messages.tr(n.getNote()), target, n.isRead(),
                n.getUpdatedAt() == null ? null : n.getUpdatedAt().atOffset(ZoneOffset.UTC),
                n.getTitle(), n.getActorNickname(), Math.max(1, n.getCount()));
    }

    /** 영어 알림 문장 (웹·앱 사전 notif.msg.*와 같음) */
    static String englishMessage(Notification n, String title) {
        String actor = n.getActorNickname() == null ? null : "@" + n.getActorNickname();
        int others = Math.max(0, n.getCount() - 1);
        String people = actor == null ? "Someone" : others > 0 ? actor + " and " + others + (others == 1 ? " other" : " others") : actor;
        return switch (n.getType()) {
            case BLOCK_APPROVED -> title + " was approved and is now in the Block Shop";
            case BLOCK_REJECTED -> title + " was sent back";
            case BLOCK_COLLECTED -> people + " added your block " + title;
            case COMBO_COLLECTED -> people + " saved your combo " + title;
            case REQUEST_ANSWERED -> (actor == null ? "A sound you asked for is here: " : actor + " posted a sound you asked for: ") + title;
            case COIN_WELCOME -> "You got " + n.getTitle() + " welcome coins for making a combo";
            case COIN_INVITED -> "You got " + n.getTitle() + " coins from " + (actor == null ? "an invite" : actor + "'s invite");
            case COIN_INVITE_FRIEND -> (actor == null ? "A friend" : actor) + " joined with your invite. You got " + n.getTitle() + " coins";
            case NEW_BLOCK -> (actor == null ? "A creator you follow posted a new block: " : actor + " posted a new block: ") + title;
            case COIN_REFUNDED -> n.getTitle() + " coins were removed because the store refunded the purchase";
            case COIN_PASS -> "Your Coin Pass renewed. You got " + n.getTitle() + " coins";
        };
    }

    private static String cut(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() > max ? value.substring(0, max) : value;
    }
}
