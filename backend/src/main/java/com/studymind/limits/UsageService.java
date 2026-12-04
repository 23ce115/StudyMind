package com.studymind.limits;

import com.studymind.config.ApiException;
import com.studymind.config.AppProperties;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Daily per-user counters, so one student can't run up the AI bill or fill the storage. */
@Service
public class UsageService {
    public static final String AI = "ai";
    public static final String UPLOAD = "upload";

    private final JdbcTemplate db;
    private final AppProperties props;

    public UsageService(JdbcTemplate db, AppProperties props) {
        this.db = db;
        this.props = props;
    }

    public int limit(String kind) {
        return AI.equals(kind) ? props.limits().aiPerDay() : props.limits().uploadsPerDay();
    }

    private LocalDate today() {
        return LocalDate.now(props.zoneId());
    }

    /** Counts one use, or throws 429 if today's limit is already reached. Limit 0 or less = unlimited. */
    public void consume(String userId, String kind) {
        int limit = limit(kind);
        if (limit <= 0) return;
        var n = db.queryForList("""
                INSERT INTO usage_counters(user_id, day, kind, count) VALUES (?, ?, ?, 1)
                ON CONFLICT (user_id, day, kind) DO UPDATE SET count = usage_counters.count + 1
                WHERE usage_counters.count < ?
                RETURNING count""", Integer.class, userId, today(), kind, limit);
        if (n.isEmpty()) throw limitReached(kind, limit);   // no row updated = already at the limit
    }

    public Map<String, Object> today(String userId) {
        Map<String, Object> out = new LinkedHashMap<>();
        for (String kind : new String[] {AI, UPLOAD}) {
            Integer used = db.query("SELECT count FROM usage_counters WHERE user_id = ? AND day = ? AND kind = ?",
                    rs -> rs.next() ? rs.getInt(1) : 0, userId, today(), kind);
            out.put(kind, Map.of("used", used == null ? 0 : used, "limit", limit(kind)));
        }
        return out;
    }

    static ApiException limitReached(String kind, int limit) {
        String what = AI.equals(kind) ? "AI actions" : "uploads";
        return new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                "You've used all " + limit + " " + what + " for today. They reset at midnight.");
    }
}
