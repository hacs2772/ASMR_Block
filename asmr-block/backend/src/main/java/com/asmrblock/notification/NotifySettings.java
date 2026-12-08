package com.asmrblock.notification;

import lombok.Getter;
import lombok.Setter;

/** users.notify_review / notify_collect / notify_request(V23) / notify_follow(V26) */
@Getter
@Setter
public class NotifySettings {
    private boolean notifyReview;
    private boolean notifyCollect;
    private boolean notifyRequest;
    private boolean notifyFollow;
}
