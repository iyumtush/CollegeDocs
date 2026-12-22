package com.collegedocs.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import javax.sql.DataSource;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

@Configuration
public class DataSourceConfig {

    @Bean
    public DataSource dataSource(AppProperties props) {
        AppProperties.Database db = props.database();
        JdbcCredentials creds = resolveCredentials(
                db != null ? db.jdbcUrl() : null,
                db != null ? db.username() : null,
                db != null ? db.password() : null,
                db != null ? db.url() : null
        );

        HikariConfig config = new HikariConfig();
        config.setJdbcUrl(creds.jdbcUrl());
        if (creds.username() != null && !creds.username().isBlank()) {
            config.setUsername(creds.username());
        }
        if (creds.password() != null && !creds.password().isBlank()) {
            config.setPassword(creds.password());
        }
        config.setDriverClassName("org.postgresql.Driver");
        config.setMaximumPoolSize(5);
        config.setMinimumIdle(1);
        config.setConnectionTimeout(30000);
        config.setIdleTimeout(60000);
        config.setMaxLifetime(300000);
        config.setKeepaliveTime(45000);
        HikariDataSource dataSource = new HikariDataSource(config);
        ensureVerificationColumns(dataSource);
        return dataSource;
    }

    private void ensureVerificationColumns(DataSource dataSource) {
        try (var conn = dataSource.getConnection();
             var stmt = conn.createStatement()) {
            var rs = stmt.executeQuery("SELECT to_regclass('\"User\"')");
            boolean tableExists = rs.next() && rs.getString(1) != null;
            rs.close();
            if (!tableExists) {
                return;
            }
            stmt.execute("""
                    ALTER TABLE "User"
                    ADD COLUMN IF NOT EXISTS "verificationStatus" TEXT NOT NULL DEFAULT 'APPROVED'
                    """);
            stmt.execute("""
                    ALTER TABLE "User"
                    ADD COLUMN IF NOT EXISTS "verifiedAt" TIMESTAMP(3)
                    """);
            stmt.execute("""
                    ALTER TABLE "User"
                    ADD COLUMN IF NOT EXISTS "verificationNote" TEXT
                    """);
            stmt.execute("""
                    ALTER TABLE "User"
                    ADD COLUMN IF NOT EXISTS "domainUnverified" BOOLEAN NOT NULL DEFAULT FALSE
                    """);
            stmt.execute("""
                    ALTER TABLE "User"
                    ADD COLUMN IF NOT EXISTS "emailDomain" TEXT
                    """);
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS "EmailDomainPolicy" (
                        "id" INTEGER PRIMARY KEY,
                        "allowAll" BOOLEAN NOT NULL DEFAULT TRUE,
                        "allowedDomains" TEXT NOT NULL DEFAULT '',
                        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
                    )
                    """);
            stmt.execute("""
                    INSERT INTO "EmailDomainPolicy" ("id", "allowAll", "allowedDomains")
                    VALUES (1, TRUE, '')
                    ON CONFLICT ("id") DO NOTHING
                    """);
            stmt.execute("""
                    CREATE TABLE IF NOT EXISTS "PendingRegistration" (
                        "email" TEXT PRIMARY KEY,
                        "name" TEXT,
                        "passwordHash" TEXT NOT NULL,
                        "role" TEXT NOT NULL,
                        "branch" TEXT,
                        "section" TEXT,
                        "collegeId" TEXT,
                        "rollNumber" TEXT,
                        "employeeId" TEXT,
                        "course" TEXT,
                        "yearOfStudy" TEXT,
                        "otp" TEXT,
                        "token" TEXT UNIQUE,
                        "expiresAt" TIMESTAMP(3) NOT NULL,
                        "attempts" INTEGER NOT NULL DEFAULT 0,
                        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
                    )
                    """);
            stmt.execute("""
                    ALTER TABLE "PendingRegistration"
                    ADD COLUMN IF NOT EXISTS "token" TEXT
                    """);
            stmt.execute("""
                    ALTER TABLE "PendingRegistration"
                    ALTER COLUMN "otp" DROP NOT NULL
                    """);
            stmt.execute("""
                    CREATE UNIQUE INDEX IF NOT EXISTS "idx_pending_registration_token"
                    ON "PendingRegistration" ("token")
                    """);
        } catch (Exception e) {
            throw new IllegalStateException("Failed ensuring faculty verification columns on User table", e);
        }
    }

    public static JdbcCredentials resolveCredentials(
            String jdbcUrl,
            String username,
            String password,
            String databaseUrl
    ) {
        if (jdbcUrl != null && !jdbcUrl.isBlank()) {
            return new JdbcCredentials(jdbcUrl.trim(), username, password);
        }

        if (databaseUrl == null || databaseUrl.isBlank()) {
            throw new IllegalStateException(
                    "Database configuration missing. Set DATABASE_URL (postgresql://...) or DB_URL, DB_USERNAME, DB_PASSWORD."
            );
        }

        String trimmed = stripQuotes(databaseUrl.trim());
        if (trimmed.startsWith("jdbc:")) {
            return new JdbcCredentials(trimmed, username, password);
        }

        if (!trimmed.startsWith("postgresql://") && !trimmed.startsWith("postgres://")) {
            throw new IllegalArgumentException(
                    "Unsupported DATABASE_URL format. Expected postgresql://, postgres://, or jdbc:postgresql://"
            );
        }

        URI uri = URI.create(trimmed);
        String host = uri.getHost();
        int port = uri.getPort() > 0 ? uri.getPort() : 5432;
        String path = uri.getPath();
        String query = uri.getRawQuery();

        String parsedJdbcUrl = "jdbc:postgresql://" + host + ":" + port + path
                + (query != null && !query.isBlank() ? "?" + query : "");

        String parsedUser = username;
        String parsedPassword = password;
        String userInfo = uri.getRawUserInfo();
        if (userInfo != null && !userInfo.isBlank()) {
            String[] parts = userInfo.split(":", 2);
            parsedUser = URLDecoder.decode(parts[0], StandardCharsets.UTF_8);
            if (parts.length > 1) {
                parsedPassword = URLDecoder.decode(parts[1], StandardCharsets.UTF_8);
            }
        }

        return new JdbcCredentials(parsedJdbcUrl, parsedUser, parsedPassword);
    }

    private static String stripQuotes(String value) {
        if (value.length() >= 2 &&
                ((value.startsWith("\"") && value.endsWith("\"")) ||
                 (value.startsWith("'") && value.endsWith("'")))) {
            return value.substring(1, value.length() - 1);
        }
        return value;
    }

    public record JdbcCredentials(String jdbcUrl, String username, String password) {}
}
