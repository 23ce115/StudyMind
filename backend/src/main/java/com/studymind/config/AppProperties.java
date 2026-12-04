package com.studymind.config;

import java.time.ZoneId;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(String zone, String uploadDir, List<String> corsOrigins, Jwt jwt, Ai ai, Demo demo,
                            String env, String frontendUrl, Google google, Storage storage, Limits limits, Mail mail) {
    public record Jwt(String secret, int ttlDays) {}
    public record Ai(boolean embeddingsEnabled) {}
    public record Demo(boolean seed) {}
    /** OAuth client id from Google Cloud Console. Empty = Google sign-in off. */
    public record Google(String clientId) {}
    /** type = local (disk, for the demo) or s3 (Cloudflare R2, AWS S3, Backblaze B2, MinIO...). */
    public record Storage(String type, String bucket, String endpoint, String region, String accessKey, String secretKey) {}
    /** Per-user daily limits and per-minute request limits. */
    public record Limits(int aiPerDay, int uploadsPerDay, int requestsPerMinute, int authPerMinute) {}
    public record Mail(String from) {}

    public ZoneId zoneId() {
        return ZoneId.of(zone);
    }

    public boolean prod() {
        return "prod".equalsIgnoreCase(env);
    }

    public boolean googleEnabled() {
        return google != null && google.clientId() != null && !google.clientId().isBlank();
    }
}
