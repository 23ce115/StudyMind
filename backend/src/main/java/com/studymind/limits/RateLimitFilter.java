package com.studymind.limits;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Simple per-minute request limit, kept in memory (fine for a single server).
 * Sign-in endpoints are limited per IP address; everything else per signed-in user (or IP).
 */
public class RateLimitFilter extends OncePerRequestFilter {
    private final int perMinute;
    private final int authPerMinute;
    private final Map<String, AtomicInteger> counts = new ConcurrentHashMap<>();
    private volatile long window = currentWindow();

    public RateLimitFilter(int perMinute, int authPerMinute) {
        this.perMinute = perMinute;
        this.authPerMinute = authPerMinute;
    }

    private static long currentWindow() {
        return System.currentTimeMillis() / 60_000;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        String p = req.getRequestURI();
        return "OPTIONS".equals(req.getMethod()) || !p.startsWith("/api/") || p.equals("/api/auth/config");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        long w = currentWindow();
        if (w != window) {
            synchronized (this) {
                if (w != window) {
                    counts.clear();
                    window = w;
                }
            }
        }
        boolean authRoute = req.getRequestURI().startsWith("/api/auth/") && "POST".equals(req.getMethod());
        var auth = SecurityContextHolder.getContext().getAuthentication();
        String who = !authRoute && auth != null && auth.getPrincipal() instanceof String id ? "u:" + id : "ip:" + req.getRemoteAddr();
        String key = (authRoute ? "auth|" : "api|") + who;
        int limit = authRoute ? authPerMinute : perMinute;
        if (limit > 0 && counts.computeIfAbsent(key, k -> new AtomicInteger()).incrementAndGet() > limit) {
            res.setStatus(429);
            res.setHeader("Retry-After", "60");
            res.setContentType("application/json");
            res.getWriter().write("{\"message\":\"Too many requests. Please wait a minute and try again.\"}");
            return;
        }
        chain.doFilter(req, res);
    }
}
