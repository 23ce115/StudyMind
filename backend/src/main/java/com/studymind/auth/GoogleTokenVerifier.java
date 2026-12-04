package com.studymind.auth;

import com.studymind.config.ApiException;
import com.studymind.config.AppProperties;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;

/** Checks the ID token that the "Sign in with Google" button gives the browser. */
@Component
public class GoogleTokenVerifier {
    private static final List<String> ISSUERS = List.of("https://accounts.google.com", "accounts.google.com");

    private final AppProperties props;
    private volatile NimbusJwtDecoder decoder;

    public GoogleTokenVerifier(AppProperties props) {
        this.props = props;
    }

    public record GoogleUser(String sub, String email, boolean emailVerified, String name, String picture) {}

    public GoogleUser verify(String idToken) {
        if (!props.googleEnabled()) throw new ApiException(HttpStatus.NOT_FOUND, "Google sign-in is not set up on this server.");
        try {
            Jwt jwt = decoder().decode(idToken);
            return new GoogleUser(jwt.getSubject(), jwt.getClaimAsString("email"),
                    Boolean.TRUE.equals(jwt.getClaimAsBoolean("email_verified")),
                    jwt.getClaimAsString("name"), jwt.getClaimAsString("picture"));
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Google sign-in failed. Please try again.");
        }
    }

    private NimbusJwtDecoder decoder() {
        if (decoder == null) {
            synchronized (this) {
                if (decoder == null) {
                    NimbusJwtDecoder d = NimbusJwtDecoder.withJwkSetUri("https://www.googleapis.com/oauth2/v3/certs").build();
                    String clientId = props.google().clientId().trim();
                    d.setJwtValidator(new DelegatingOAuth2TokenValidator<>(new JwtTimestampValidator(), jwt -> {
                        boolean ok = ISSUERS.contains(String.valueOf(jwt.getClaimAsString("iss")))
                                && jwt.getAudience() != null && jwt.getAudience().contains(clientId);
                        return ok ? OAuth2TokenValidatorResult.success()
                                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Wrong issuer or audience", null));
                    }));
                    decoder = d;
                }
            }
        }
        return decoder;
    }
}
