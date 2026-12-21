package com.collegedocs.security;

import com.collegedocs.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;

@Service
public class JwtService {
    private final SecretKey signingKey;
    private final long expirationHours;

    public JwtService(AppProperties props) {
        String secret = props.jwt() != null && props.jwt().secret() != null && !props.jwt().secret().isBlank()
                ? props.jwt().secret()
                : "collegedocs-default-dev-jwt-secret-key-change-me-32bytes";
        this.signingKey = buildKey(secret);
        this.expirationHours = props.jwt() != null && props.jwt().expirationHours() > 0
                ? props.jwt().expirationHours()
                : 8L;
    }

    private static SecretKey buildKey(String secret) {
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) {
            try {
                bytes = MessageDigest.getInstance("SHA-256").digest(bytes);
            } catch (NoSuchAlgorithmException e) {
                throw new IllegalStateException("SHA-256 not available", e);
            }
        }
        return Keys.hmacShaKeyFor(bytes);
    }

    public String generateToken(String userId, String role, String branch, String section) {
        Instant now = Instant.now();
        Instant expiry = now.plus(expirationHours, ChronoUnit.HOURS);

        var builder = Jwts.builder()
                .claim("userId", userId)
                .claim("role", role)
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry));

        if (branch != null) {
            builder.claim("branch", branch);
        }
        if (section != null) {
            builder.claim("section", section);
        }

        return builder.signWith(signingKey).compact();
    }

    public AuthenticatedUser parseToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        return new AuthenticatedUser(
                claims.get("userId", String.class),
                claims.get("role", String.class),
                claims.get("branch", String.class),
                claims.get("section", String.class)
        );
    }
}
