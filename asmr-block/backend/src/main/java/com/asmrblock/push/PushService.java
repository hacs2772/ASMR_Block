package com.asmrblock.push;

import com.asmrblock.config.AppProperties;
import com.asmrblock.i18n.Lang;
import com.asmrblock.notification.NotificationDtos.NotificationResponse;
import com.asmrblock.notification.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 휴대폰 푸시 알림 (V30): 알림함에 새 알림이 생기면 그 사람이 "휴대폰으로도 받기"를 켠 기기로 Expo 푸시.
 * 알림을 만드는 곳은 그대로 두고, 15초마다 아직 안 보낸 새 알림을 모아 보냄 (저장이 끝난 것만, 요청을 느리게 하지 않음).
 * 잠자는 중에 깨우지 않게 소리·진동 없이 (안드로이드 채널 "alerts"도 조용히). 담김 소식처럼 한 줄로 묶이는 알림은 처음 한 번만.
 * 앱을 지운 기기(DeviceNotRegistered)는 지움. 꺼져 있으면(app.push.enabled=false) 아무것도 안 보냄
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PushService {

    /** Expo 푸시 토큰 모양: ExponentPushToken[…] 또는 ExpoPushToken[…] */
    static final String TOKEN_PATTERN = "^Expo(nent)?PushToken\\[[A-Za-z0-9_-]{8,120}]$";
    /** 한 사람의 기기 수 */
    static final int MAX_DEVICES = 10;
    /** 한 번에 잡는 알림 수 · 이보다 오래된 알림은 보내지 않음(서버가 꺼져 있다 켜진 경우 옛 알림이 쏟아지지 않게) */
    static final int BATCH = 500;
    static final int MAX_AGE_MINUTES = 30;
    static final String CHANNEL = "alerts";

    private final PushMapper pushMapper;
    private final ExpoPushClient client;
    private final AppProperties properties;

    @Transactional
    public void register(Long userId, String token, String platform) {
        pushMapper.upsert(userId, token, platform == null || platform.isBlank() ? null : platform);
        pushMapper.trimToNewest(userId, MAX_DEVICES);
    }

    @Transactional
    public void unregister(Long userId, String token) {
        pushMapper.delete(userId, token);
    }

    /** 탈퇴하면 기기도 지움 */
    @Transactional
    public void deleteAllOf(Long userId) {
        pushMapper.deleteAllOf(userId);
    }

    /** 아직 안 보낸 새 알림을 보냄. 보낸 메시지 수를 돌려줌 (테스트에서 바로 부름) */
    @Scheduled(fixedDelayString = "${app.push.interval:15s}", initialDelayString = "${app.push.interval:15s}")
    public int sendPending() {
        if (!properties.push().enabled()) {
            return 0;
        }
        int sent = 0;
        for (int round = 0; round < 10; round++) {
            List<PendingPush> pending = pushMapper.claimPending(BATCH, MAX_AGE_MINUTES);
            if (!pending.isEmpty()) {
                sent += send(pending);
            }
            // 덜 찼으면 남은 게 없음 (기기 없는 사람 알림은 잡기만 하고 빠져서 pending이 적을 수 있음 → 한 번 더 확인은 다음 차례에)
            if (pending.size() < BATCH) {
                break;
            }
        }
        return sent;
    }

    private int send(List<PendingPush> pending) {
        List<Long> userIds = pending.stream().map(PendingPush::getUserId).distinct().toList();
        Map<Long, List<String>> devices = pushMapper.findDevices(userIds).stream()
                .collect(Collectors.groupingBy(PushDevice::getUserId, Collectors.mapping(PushDevice::getToken, Collectors.toList())));
        List<Map<String, Object>> messages = new ArrayList<>();
        List<String> tokens = new ArrayList<>();
        for (PendingPush p : pending) {
            List<String> to = devices.getOrDefault(p.getUserId(), List.of());
            if (to.isEmpty()) {
                continue;
            }
            NotificationResponse r = Lang.with(p.getLanguage(), () -> NotificationService.toResponse(p));
            for (String token : to) {
                messages.add(message(token, r));
                tokens.add(token);
            }
        }
        if (messages.isEmpty()) {
            return 0;
        }
        List<ExpoPushClient.Ticket> tickets = client.send(messages);
        int ok = 0;
        for (int i = 0; i < tickets.size(); i++) {
            ExpoPushClient.Ticket t = tickets.get(i);
            if (t.ok()) {
                ok++;
            } else if (t.gone()) {
                pushMapper.deleteToken(tokens.get(i));
            }
        }
        if (ok < messages.size()) {
            log.info("휴대폰 알림 {}개 중 {}개를 보냈어요", messages.size(), ok); // i18n-ok
        }
        return ok;
    }

    /** Expo 푸시 메시지 하나 (소리 없이, 누르면 앱이 data.target으로 감) */
    static Map<String, Object> message(String token, NotificationResponse r) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("kind", "notification");
        data.put("notificationId", r.id());
        data.put("type", r.type().name());
        if (r.target() != null) {
            Map<String, Object> target = new LinkedHashMap<>();
            target.put("kind", r.target().kind());
            target.put("id", r.target().id());
            target.put("creatorId", r.target().creatorId());
            data.put("target", target);
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("to", token);
        m.put("title", "ASMR Block");
        m.put("body", r.note() == null ? r.message() : r.message() + "\n" + r.note());
        m.put("data", data);
        m.put("channelId", CHANNEL);
        m.put("priority", "normal");
        return m;
    }
}
