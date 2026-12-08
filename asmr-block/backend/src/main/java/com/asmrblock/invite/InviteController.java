package com.asmrblock.invite;

import com.asmrblock.common.ApiResponse;
import com.asmrblock.config.AppProperties;
import com.asmrblock.invite.InviteDtos.InviteLookup;
import com.asmrblock.invite.InviteDtos.InviteResponse;
import com.asmrblock.invite.InviteDtos.RedeemRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** 친구 초대 (V24): 내 초대 코드·현황, 친구 코드 넣기, 초대 링크 미리 보기 */
@RestController
@RequiredArgsConstructor
public class InviteController {

    private final InviteService inviteService;
    private final AppProperties properties;

    @GetMapping("/api/v1/me/invite")
    public ApiResponse<InviteResponse> mine(@AuthenticationPrincipal Long userId) {
        return ApiResponse.ok(inviteService.mine(userId));
    }

    @PostMapping("/api/v1/me/invite/redeem")
    public ApiResponse<InviteResponse> redeem(@AuthenticationPrincipal Long userId, @Valid @RequestBody RedeemRequest request) {
        InviteService.Redeemed redeemed = inviteService.redeem(userId, request.code());
        int bonus = properties.coins().inviteBonus();
        return ApiResponse.ok(redeemed.rewardedNow()
                ? "초대 코드를 넣었어요. 코인 %d개를 받았어요.".formatted(bonus)
                : "초대 코드를 넣었어요. 첫 조합을 만들면 두 분 모두 코인 %d개를 받아요.".formatted(bonus), redeemed.invite());
    }

    /** 초대 링크(/i/{code})를 연 사람에게 누가 초대했는지 (로그인 없이) */
    @GetMapping("/api/v1/invites/{code}")
    public ApiResponse<InviteLookup> lookup(@PathVariable String code) {
        return ApiResponse.ok(inviteService.lookup(code));
    }
}
