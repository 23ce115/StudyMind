package com.studymind.auth;

import com.studymind.config.ApiException;
import com.studymind.config.AppProperties;
import com.studymind.config.JwtService;
import com.studymind.config.Me;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AuthTokens tokens;
    private final Mailer mailer;
    private final GoogleTokenVerifier google;
    private final AppProperties props;

    public AuthController(UserRepository users, PasswordEncoder encoder, JwtService jwt, AuthTokens tokens, Mailer mailer,
                          GoogleTokenVerifier google, AppProperties props) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
        this.tokens = tokens;
        this.mailer = mailer;
        this.google = google;
        this.props = props;
    }

    public record RegisterRequest(
            @NotBlank @Size(max = 160) String name,
            @NotBlank @Email @Size(max = 200) String email,
            @NotBlank @Size(min = 8, max = 100) String password,
            @Size(max = 160) String program) {}

    public record LoginRequest(@NotBlank String email, @NotBlank String password) {}

    public record GoogleRequest(@NotBlank String credential) {}

    public record TokenRequest(@NotBlank String token) {}

    public record EmailRequest(@NotBlank @Email String email) {}

    public record ResetRequest(@NotBlank String token, @NotBlank @Size(min = 8, max = 100) String password) {}

    /** Which sign-in options this server offers, so the login page can show the right buttons. */
    @GetMapping("/config")
    public Map<String, Object> config() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("google", props.googleEnabled());
        m.put("googleClientId", props.googleEnabled() ? props.google().clientId() : null);
        m.put("demo", props.demo().seed());
        return m;
    }

    @PostMapping("/register")
    @Transactional
    public Map<String, Object> register(@Valid @RequestBody RegisterRequest r) {
        String email = r.email().trim().toLowerCase();
        if (users.findByEmailIgnoreCase(email).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with that email already exists.");
        }
        User u = new User();
        u.setEmail(email);
        u.setPasswordHash(encoder.encode(r.password()));
        u.setFullName(r.name().trim());
        u.setName(r.name().trim().split("\\s+")[0]);
        u.setProgram(r.program() == null ? "" : r.program().trim());
        users.saveAndFlush(u);   // the token row below references this user
        mailer.sendVerification(u, tokens.create(u.getId(), AuthTokens.VERIFY, Duration.ofHours(24)));
        return session(u);
    }

    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody LoginRequest r) {
        User u = users.findByEmailIgnoreCase(r.email().trim()).orElse(null);
        if (u != null && u.getPasswordHash() == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "This account uses Google sign-in. Press \"Continue with Google\".");
        }
        if (u == null || !encoder.matches(r.password(), u.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Wrong email or password.");
        }
        return session(u);
    }

    /** Sign in (or sign up) with a Google ID token from Google Identity Services. */
    @PostMapping("/google")
    @Transactional
    public Map<String, Object> google(@Valid @RequestBody GoogleRequest r) {
        var g = google.verify(r.credential());
        if (g.email() == null || !g.emailVerified()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Your Google account's email isn't verified.");
        }
        User u = users.findByGoogleSub(g.sub())
                .or(() -> users.findByEmailIgnoreCase(g.email()))
                .orElseGet(() -> {
                    User n = new User();
                    n.setEmail(g.email().toLowerCase());
                    String full = g.name() == null || g.name().isBlank() ? g.email().split("@")[0] : g.name().trim();
                    n.setFullName(full);
                    n.setName(full.split("\\s+")[0]);
                    n.setProgram("");
                    return n;
                });
        u.setGoogleSub(g.sub());
        u.setEmailVerified(true);   // Google already checked it
        if (g.picture() != null) u.setAvatarUrl(g.picture());
        users.save(u);
        return session(u);
    }

    @PostMapping("/verify-email")
    @Transactional
    public Map<String, Object> verifyEmail(@Valid @RequestBody TokenRequest r) {
        String userId = tokens.consume(r.token(), AuthTokens.VERIFY)
                .orElseThrow(() -> ApiException.bad("This link has expired or was already used. Sign in and ask for a new one."));
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("Account"));
        u.setEmailVerified(true);
        users.save(u);
        return session(u);
    }

    /** Sends a fresh verification email to the signed-in user. */
    @PostMapping("/resend-verification")
    public Map<String, Boolean> resend() {
        User u = users.findById(Me.id()).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Please sign in again."));
        if (!u.isEmailVerified()) mailer.sendVerification(u, tokens.create(u.getId(), AuthTokens.VERIFY, Duration.ofHours(24)));
        return Map.of("ok", true);
    }

    /** Always answers ok, so nobody can use it to find out which emails have accounts. */
    @PostMapping("/forgot-password")
    public Map<String, Boolean> forgot(@Valid @RequestBody EmailRequest r) {
        users.findByEmailIgnoreCase(r.email().trim())
                .ifPresent(u -> mailer.sendReset(u, tokens.create(u.getId(), AuthTokens.RESET, Duration.ofHours(1))));
        return Map.of("ok", true);
    }

    @PostMapping("/reset-password")
    @Transactional
    public Map<String, Object> reset(@Valid @RequestBody ResetRequest r) {
        String userId = tokens.consume(r.token(), AuthTokens.RESET)
                .orElseThrow(() -> ApiException.bad("This reset link has expired or was already used. Ask for a new one."));
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("Account"));
        u.setPasswordHash(encoder.encode(r.password()));
        u.setEmailVerified(true);   // they proved they can read the inbox
        users.save(u);
        return session(u);
    }

    private Map<String, Object> session(User u) {
        return Map.of("token", jwt.issue(u.getId()), "user", MeController.profile(u));
    }
}
