package com.asmrblock.notification;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface NotificationMapper {

    void insert(Notification notification);

    /** 안 읽은 같은 담김 소식이 있으면 사람 수만 늘림 → 바뀐 줄 수 */
    int bumpUnread(@Param("userId") Long userId, @Param("type") NotificationType type,
                   @Param("blockId") Long blockId, @Param("playlistId") Long playlistId,
                   @Param("actorNickname") String actorNickname, @Param("title") String title);

    List<Notification> findByUser(@Param("userId") Long userId, @Param("offset") int offset, @Param("limit") int limit);

    long countByUser(Long userId);

    long countUnread(Long userId);

    int markRead(@Param("userId") Long userId, @Param("ids") List<Long> ids);

    int deleteOlderThanDays(int days);

    /** 알림 설정 (없는 사람이면 null) */
    NotifySettings findSettings(Long userId);

    void updateSettings(@Param("userId") Long userId, @Param("review") boolean review, @Param("collect") boolean collect,
                        @Param("request") Boolean request, @Param("follow") Boolean follow);

    int insertRequestAnswered(@Param("requestId") Long requestId, @Param("blockId") Long blockId,
                              @Param("uploaderId") Long uploaderId, @Param("title") String title, @Param("actor") String actor);

    /** 팔로우한 크리에이터의 새 블록 (V26): 팔로워에게 한 번에 → 만든 알림 수 */
    int insertNewBlock(@Param("creatorId") Long creatorId, @Param("blockId") Long blockId,
                       @Param("title") String title, @Param("actor") String actor);
}
