package com.studymind.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/** With APP_ENV=prod, refuses to start with demo-only settings that would be unsafe on the internet. */
@Component
@Order(0)
public class ProductionGuard implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(ProductionGuard.class);
    static final String DEMO_SECRET = "change-me-this-is-a-local-demo-secret-of-at-least-32-bytes";

    private final AppProperties props;
    private final com.studymind.auth.Mailer mailer;

    public ProductionGuard(AppProperties props, com.studymind.auth.Mailer mailer) {
        this.props = props;
        this.mailer = mailer;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!props.prod()) {
            log.info("Running in local/demo mode (APP_ENV is not 'prod').");
            return;
        }
        String secret = props.jwt().secret();
        if (secret == null || secret.length() < 32 || secret.equals(DEMO_SECRET)) {
            throw new IllegalStateException("APP_ENV=prod needs JWT_SECRET set to a random string of at least 32 characters.");
        }
        if (props.corsOrigins().stream().anyMatch(o -> o.contains("*"))) {
            throw new IllegalStateException("APP_ENV=prod: CORS_ORIGINS must list exact site addresses, without '*'.");
        }
        if (props.frontendUrl() == null || props.frontendUrl().contains("localhost")) {
            log.warn("FRONTEND_URL is not set to your public site, so email links will point to localhost.");
        }
        if (!"s3".equalsIgnoreCase(props.storage().type())) {
            log.warn("STORAGE_TYPE is 'local': uploaded files are lost whenever the server restarts on most free hosts.");
        }
        if (!mailer.configured()) {
            log.warn("No email settings (BREVO_API_KEY or MAIL_HOST): verification and reset emails are only written to the log.");
        }
        if (props.demo().seed()) {
            log.warn("DEMO_SEED is on in production: everyone can sign in to the shared demo account.");
        }
    }
}
