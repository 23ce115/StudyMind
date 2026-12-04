package com.studymind.config;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;

/** The signed-in user's id, taken from the JWT. */
public final class Me {
    private Me() {}

    public static String id() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof String id)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Please sign in again.");
        }
        return id;
    }
}
