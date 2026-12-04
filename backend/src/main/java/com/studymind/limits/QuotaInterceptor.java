package com.studymind.limits;

import com.studymind.ai.AiService;
import com.studymind.config.Me;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/** Counts the requests that call the AI provider or store a file against the user's daily limit. */
@Component
public class QuotaInterceptor implements HandlerInterceptor {
    private static final Pattern AI_ROUTES = Pattern.compile(
            "^/api/(chats/[^/]+/messages|documents/[^/]+/(flashcards|quizzes|mindmap))/?$");
    private static final Pattern UPLOAD_ROUTE = Pattern.compile("^/api/documents/?$");

    private final UsageService usage;
    private final AiService ai;

    public QuotaInterceptor(UsageService usage, AiService ai) {
        this.usage = usage;
        this.ai = ai;
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        if (!"POST".equals(req.getMethod())) return true;
        String path = req.getRequestURI();
        if (UPLOAD_ROUTE.matcher(path).matches()) {
            usage.consume(Me.id(), UsageService.UPLOAD);
        } else if (ai.enabled() && AI_ROUTES.matcher(path).matches()) {
            // Offline mode costs nothing, so it isn't counted.
            usage.consume(Me.id(), UsageService.AI);
        }
        return true;
    }
}
