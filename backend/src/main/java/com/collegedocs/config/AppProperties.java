package com.collegedocs.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        Jwt jwt,
        Cors cors,
        Brevo brevo,
        Cloudinary cloudinary,
        Support support,
        Database database
) {
    public record Jwt(String secret, long expirationHours) {}
    public record Cors(String allowedOrigins) {}
    public record Brevo(String apiKey, String senderEmail, String senderName) {}
    public record Cloudinary(String cloudName, String apiKey, String apiSecret) {}
    public record Support(String email) {}
    public record Database(String url, String jdbcUrl, String username, String password) {}
}
