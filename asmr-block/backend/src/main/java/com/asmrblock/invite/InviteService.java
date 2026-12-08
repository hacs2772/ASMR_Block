package com.asmrblock.invite;

import com.asmrblock.coin.CoinService;
import com.asmrblock.coin.CoinTransactionType;
import com.asmrblock.common.ApiException;
import com.asmrblock.config.AppProperties;
import com.asmrblock.invite.InviteDtos.InviteLookup;
import com.asmrblock.invite.InviteDtos.InviteResponse;
import com.asmrblock.invite.InviteDtos.Inviter;
import com.asmrblock.notification.NotificationService;
import com.asmrblock.notification.NotificationType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Objects;

/**
 * 환영 코인 + 친구 초대 (V24). 모두 "받은 코인"이라 크리에이터 정산과 상관없음.
 * 환영 코인 = 처음으로 내 조합을 만들면 한 번 (welcomeBonus).
 * 친구 초대 = 친구가 내 초대 코드를 가입하고 redeemDays일 안에 넣고 → 그 친구가 첫 조합을 만들면
 * 두 사람 모두 inviteBonus (초대한 사람은 inviteMax명까지).
 */
@Service
@RequiredArgsConstructor
public class InviteService {

    /** 가입하고 며칠 안에 초대 코드를 넣을 수 있는지 */
    static final int REDEEM_DAYS = 7;
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int CODE_LENGTH = 8;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final InviteMapper inviteMapper;
    private final CoinService coinService;
    private final NotificationService notificationService;
    private final AppProperties properties;

    /** 내 초대 정보 (초대 코드는 처음 볼 때 만듦) */
    @Transactional
    public InviteResponse mine(Long userId) {
        InviteInfo info = inviteMapper.findInfo(userId).orElseThrow(() -> ApiException.notFound("사용자를 찾을 수 없습니다."));
        if (info.getInviteCode() == null) {
            String code = newCode();
            if (inviteMapper.setCode(userId, code) > 0) {
                info.setInviteCode(code);
            } else {
                info = inviteMapper.findInfo(userId).orElseThrow();
            }
        }
        AppProperties.Coins coins = properties.coins();
        Inviter inviter = info.getInvitedBy() == null ? null
                : new Inviter(info.getInvitedBy(), info.getInvitedByNickname(), info.getInviteRewardedAt() != null);
        return new InviteResponse(info.getInviteCode(), coins.inviteBonus(), coins.inviteMax(),
                inviteMapper.countInvited(userId), inviteMapper.countRewarded(userId),
                coins.welcomeBonus(), info.getWelcomeCoinsAt() != null, inviter,
                canRedeem(info), REDEEM_DAYS);
    }

    /** 초대 링크를 연 사람에게: 누가 초대했는지 (로그인 없이) */
    @Transactional(readOnly = true)
    public InviteLookup lookup(String rawCode) {
        String code = normalize(rawCode);
        Long inviterId = inviteMapper.findUserIdByCode(code).orElseThrow(() -> ApiException.notFound("초대 코드를 찾을 수 없어요."));
        return new InviteLookup(code, inviteMapper.findNickname(inviterId).orElse(null), properties.coins().inviteBonus());
    }

    public record Redeemed(InviteResponse invite, boolean rewardedNow) {
    }

    /** 친구의 초대 코드 넣기. 이미 첫 조합이 있으면 바로 두 사람 모두 코인 */
    @Transactional
    public Redeemed redeem(Long userId, String rawCode) {
        if (properties.coins().inviteBonus() <= 0) {
            throw ApiException.badRequest("지금은 친구 초대 이벤트를 하지 않아요.");
        }
        InviteInfo info = inviteMapper.lockInfo(userId).orElseThrow(() -> ApiException.notFound("사용자를 찾을 수 없습니다."));
        String code = normalize(rawCode);
        if (info.getInvitedBy() != null) {
            throw ApiException.badRequest("초대 코드는 한 번만 넣을 수 있어요.");
        }
        Long inviterId = inviteMapper.findUserIdByCode(code).orElseThrow(() -> ApiException.notFound("초대 코드를 찾을 수 없어요."));
        if (Objects.equals(inviterId, userId)) {
            throw ApiException.badRequest("내 초대 코드는 넣을 수 없어요. 친구에게 보내 주세요.");
        }
        if (!canRedeem(info)) {
            throw ApiException.badRequest("초대 코드는 가입하고 %d일 안에만 넣을 수 있어요.".formatted(REDEEM_DAYS));
        }
        InviteInfo inviterInfo = inviteMapper.findInfo(inviterId).orElseThrow(() -> ApiException.notFound("초대 코드를 찾을 수 없어요."));
        if (Objects.equals(inviterInfo.getInvitedBy(), userId)) {
            throw ApiException.badRequest("나를 초대한 친구의 코드는 넣을 수 없어요.");
        }
        inviteMapper.setInvitedBy(userId, inviterId);
        boolean rewarded = inviteMapper.hasCombo(userId) && rewardInvite(userId);
        return new Redeemed(mine(userId), rewarded);
    }

    /**
     * 내 조합을 만든 뒤 (PlaylistService.create): 처음이면 환영 코인, 초대받았으면 초대 코인.
     * 조건이 안 맞으면(이미 받음·초대 없음·이벤트 끔) 그냥 넘어감
     */
    @Transactional
    public void onComboCreated(Long userId) {
        int welcome = properties.coins().welcomeBonus();
        if (welcome > 0 && inviteMapper.markWelcome(userId) > 0
                && coinService.giveBonus(userId, welcome, CoinTransactionType.WELCOME, null)) {
            notificationService.coinsReceived(userId, NotificationType.COIN_WELCOME, welcome, null);
        }
        rewardInvite(userId);
    }

    /** 초대받은 사람이 첫 조합을 만들었을 때: 두 사람 모두 코인 (초대한 사람은 inviteMax명까지) → 줬으면 true */
    private boolean rewardInvite(Long userId) {
        int bonus = properties.coins().inviteBonus();
        if (bonus <= 0) {
            return false;
        }
        InviteInfo info = inviteMapper.findInfo(userId).orElse(null);
        if (info == null || info.getInvitedBy() == null || info.getInviteRewardedAt() != null) {
            return false;
        }
        Long inviterId = info.getInvitedBy();
        // 초대한 사람 줄을 먼저 잠가서, 친구 여럿이 동시에 첫 조합을 만들어도 최대 수를 넘지 않게
        boolean inviterActive = inviteMapper.lockInfo(inviterId).isPresent();
        if (inviteMapper.markInviteRewarded(userId) == 0) {
            return false;
        }
        String inviterName = info.getInvitedByNickname();
        if (coinService.giveBonus(userId, bonus, CoinTransactionType.INVITE, inviterName == null ? null : "@" + inviterName)) {
            notificationService.coinsReceived(userId, NotificationType.COIN_INVITED, bonus, inviterName);
        }
        if (inviterActive && inviteMapper.countRewarded(inviterId) <= properties.coins().inviteMax()) {
            String friendName = inviteMapper.findNickname(userId).orElse(null);
            if (coinService.giveBonus(inviterId, bonus, CoinTransactionType.INVITE, friendName == null ? null : "@" + friendName)) {
                notificationService.coinsReceived(inviterId, NotificationType.COIN_INVITE_FRIEND, bonus, friendName);
            }
        }
        return true;
    }

    private static boolean canRedeem(InviteInfo info) {
        return info.getInvitedBy() == null && info.getCreatedAt() != null
                && info.getCreatedAt().isAfter(LocalDateTime.now().minusDays(REDEEM_DAYS));
    }

    private String newCode() {
        for (int attempt = 0; attempt < 10; attempt++) {
            StringBuilder sb = new StringBuilder(CODE_LENGTH);
            for (int i = 0; i < CODE_LENGTH; i++) {
                sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            }
            String code = sb.toString();
            if (!inviteMapper.existsCode(code)) {
                return code;
            }
        }
        throw new IllegalStateException("초대 코드를 만들지 못했어요."); // i18n-ok (거의 일어나지 않음)
    }

    /** 링크에서 온 코드: 대문자로, 띄어쓰기·하이픈 빼고 */
    static String normalize(String code) {
        return code == null ? "" : code.toUpperCase().replaceAll("[\\s-]", "");
    }
}
