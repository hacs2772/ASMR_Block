package com.asmrblock.invite;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class InviteDtos {

    private InviteDtos() {
    }

    /**
     * 내 초대 정보. code = 친구에게 보낼 초대 코드 (링크는 웹·앱이 자기 주소로 /i/{code}), bonus = 두 사람이 각각 받는 코인, max = 코인을 받을 수 있는 친구 수,
     * invited = 내 코드를 넣은 친구 수, rewarded = 그중 첫 조합까지 만들어서 코인을 받은 친구 수,
     * welcomeBonus·welcomeReceived = 첫 조합 환영 코인, invitedBy = 나를 초대한 사람 (없으면 null),
     * canRedeem = 지금 초대 코드를 넣을 수 있는지 (가입하고 redeemDays일 안, 아직 안 넣었을 때)
     */
    public record InviteResponse(String code, int bonus, int max, long invited, long rewarded,
                                 int welcomeBonus, boolean welcomeReceived, Inviter invitedBy,
                                 boolean canRedeem, int redeemDays) {
    }

    /** 나를 초대한 사람. rewarded = 초대 코인을 이미 받았는지 (첫 조합을 만들면 받음) */
    public record Inviter(Long id, String nickname, boolean rewarded) {
    }

    public record RedeemRequest(@NotBlank(message = "초대 코드를 적어 주세요.") @Size(max = 40) String code) {
    }

    /** 초대 링크를 연 사람에게 보여 줄 것 (로그인 없이): 누가 초대했는지 + 받을 코인 */
    public record InviteLookup(String code, String nickname, int bonus) {
    }
}
