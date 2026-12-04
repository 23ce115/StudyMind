package com.studymind.config;

import com.studymind.auth.UserRepository;
import com.studymind.stats.Activity;
import com.studymind.stats.ActivityRepository;
import jakarta.servlet.http.HttpServletResponse;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * XP and the activity feed. XP gained in a request is also sent back in the
 * X-XP / X-XP-Reason headers so the frontend can show its "+10 XP" pop.
 */
@Service
public class Xp {
    public static final String HEADER = "X-XP";
    public static final String REASON_HEADER = "X-XP-Reason";

    private final UserRepository users;
    private final ActivityRepository activity;

    public Xp(UserRepository users, ActivityRepository activity) {
        this.users = users;
        this.activity = activity;
    }

    @Transactional
    public void gain(String userId, int n, String reason) {
        if (n <= 0) return;
        users.addXp(userId, n);
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            HttpServletResponse res = attrs.getResponse();
            if (res != null && !res.isCommitted()) {
                String prev = res.getHeader(HEADER);
                int total = n + (prev == null ? 0 : Integer.parseInt(prev));
                res.setHeader(HEADER, String.valueOf(total));
                res.setHeader(REASON_HEADER, URLEncoder.encode(reason, StandardCharsets.UTF_8));
            }
        }
    }

    public void log(String userId, String type, String title, String sub) {
        Activity a = new Activity();
        a.setUserId(userId);
        a.setType(type);
        a.setTitle(title.length() > 250 ? title.substring(0, 250) : title);
        a.setSub(sub);
        a.setAt(java.time.Instant.now());
        activity.save(a);
    }
}
