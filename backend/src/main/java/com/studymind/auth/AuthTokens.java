package com.studymind.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** One-time tokens for email links (verify email, reset password). Only a hash is stored. */
@Service
public class AuthTokens {
    public static final String VERIFY = "verify";
    public static final String RESET = "reset";
    private static final SecureRandom RND = new SecureRandom();

    private final JdbcTemplate db;

    public AuthTokens(JdbcTemplate db) {
        this.db = db;
    }

    @Transactional
    public String create(String userId, String purpose, Duration ttl) {
        // Only the newest link of each kind works.
        db.update("DELETE FROM auth_tokens WHERE user_id = ? AND purpose = ?", userId, purpose);
        byte[] raw = new byte[32];
        RND.nextBytes(raw);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        db.update("INSERT INTO auth_tokens(token_hash, user_id, purpose, expires_at) VALUES (?,?,?,?)",
                hash(token), userId, purpose, Timestamp.from(Instant.now().plus(ttl)));
        return token;
    }

    /** Marks the token used and returns its user id, if it is valid, unused and not expired. */
    @Transactional
    public Optional<String> consume(String token, String purpose) {
        if (token == null || token.isBlank()) return Optional.empty();
        var ids = db.queryForList("""
                UPDATE auth_tokens SET used_at = now()
                WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > now()
                RETURNING user_id""", String.class, hash(token.trim()), purpose);
        return ids.stream().findFirst();
    }

    static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
