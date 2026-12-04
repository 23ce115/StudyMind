package com.studymind.auth;

import com.studymind.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.http.MediaType;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/**
 * Sends account emails. Three ways, picked from the settings:
 *  1. BREVO_API_KEY set: Brevo's HTTPS API (works on Render's free plan, which blocks SMTP ports).
 *  2. MAIL_HOST set: any SMTP server.
 *  3. Neither: the email is written to the log, so the local demo needs no mail server.
 */
@Service
public class Mailer {
    private static final Logger log = LoggerFactory.getLogger(Mailer.class);

    private final ObjectProvider<JavaMailSender> sender;
    private final AppProperties props;
    private static final Pattern NAMED = Pattern.compile("^\\s*(.*?)\\s*<([^>]+)>\\s*$");
    private final boolean smtp;
    private final String brevoKey;
    private final String brevoUrl;
    private final RestClient http = RestClient.create();
    private final com.fasterxml.jackson.databind.ObjectMapper json = new com.fasterxml.jackson.databind.ObjectMapper();

    public Mailer(ObjectProvider<JavaMailSender> sender, AppProperties props, @Value("${spring.mail.host:}") String host,
                  @Value("${BREVO_API_KEY:}") String brevoKey,
                  @Value("${BREVO_API_URL:https://api.brevo.com/v3/smtp/email}") String brevoUrl) {
        this.sender = sender;
        this.props = props;
        this.smtp = !host.isBlank();
        this.brevoKey = brevoKey.trim();
        this.brevoUrl = brevoUrl;
        log.info("Account emails: {}", !this.brevoKey.isEmpty() ? "Brevo API" : smtp ? "SMTP " + host : "written to the log (no mail settings)");
    }

    public boolean configured() {
        return smtp || !brevoKey.isEmpty();
    }

    public String link(String path, String token) {
        String base = props.frontendUrl().replaceAll("/+$", "");
        return base + path + "?token=" + token;
    }

    @Async
    public void send(String to, String subject, String body) {
        if (!configured()) {
            log.info("[email not sent: no mail settings] To: {} | {}\n{}", to, subject, body);
            return;
        }
        try {
            if (!brevoKey.isEmpty()) {
                sendBrevo(to, subject, body);
                return;
            }
            SimpleMailMessage m = new SimpleMailMessage();
            m.setFrom(props.mail().from());
            m.setTo(to);
            m.setSubject(subject);
            m.setText(body);
            sender.getObject().send(m);
        } catch (Exception e) {
            log.error("Could not send email to {}: {}", to, e.getMessage(), e);
        }
    }

    private void sendBrevo(String to, String subject, String body) throws Exception {
        String from = props.mail().from();
        var m = NAMED.matcher(from);
        Map<String, String> sender = m.matches() ? Map.of("name", m.group(1).isBlank() ? "StudyMind" : m.group(1), "email", m.group(2).trim())
                : Map.of("name", "StudyMind", "email", from.trim());
        http.post().uri(brevoUrl)
                .header("api-key", brevoKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(json.writeValueAsString(Map.of("sender", sender, "to", List.of(Map.of("email", to)), "subject", subject, "textContent", body)))
                .retrieve()
                .toBodilessEntity();
    }

    public void sendVerification(User u, String token) {
        send(u.getEmail(), "Confirm your StudyMind email", """
                Hi %s,

                Welcome to StudyMind! Confirm your email address by opening this link:

                %s

                The link works for 24 hours. If you didn't create an account, you can ignore this email.

                StudyMind""".formatted(u.getName(), link("/verify-email", token)));
    }

    public void sendReset(User u, String token) {
        send(u.getEmail(), "Reset your StudyMind password", """
                Hi %s,

                Someone (hopefully you) asked to reset your StudyMind password. Choose a new one here:

                %s

                The link works for 1 hour. If you didn't ask for this, ignore this email and your password stays the same.

                StudyMind""".formatted(u.getName(), link("/reset-password", token)));
    }
}
