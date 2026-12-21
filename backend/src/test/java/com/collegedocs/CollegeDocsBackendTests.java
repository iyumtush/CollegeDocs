package com.collegedocs;

import com.collegedocs.auth.UserEntity;
import com.collegedocs.certificate.CertificateService;
import com.collegedocs.config.AppProperties;
import com.collegedocs.config.DataSourceConfig;
import com.collegedocs.request.RequestDtos;
import com.collegedocs.request.RequestEntity;
import com.collegedocs.security.AuthenticatedUser;
import com.collegedocs.security.JwtService;
import com.collegedocs.storage.CloudinaryService;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;

class CollegeDocsBackendTests {

    @Test
    void parsesPrismaPostgresUrl() {
        var creds = DataSourceConfig.resolveCredentials(
                null,
                null,
                null,
                "\"postgresql://admin:p%40ss@db.example.com:5432/collegedocs?sslmode=require\""
        );
        assertEquals("jdbc:postgresql://db.example.com:5432/collegedocs?sslmode=require", creds.jdbcUrl());
        assertEquals("admin", creds.username());
        assertEquals("p@ss", creds.password());
    }

    @Test
    void jwtRoundTripWorksWithShortSecret() {
        AppProperties props = new AppProperties(
                new AppProperties.Jwt("shortsecret", 8),
                new AppProperties.Cors("http://localhost:5173"),
                new AppProperties.Brevo("", "", ""),
                new AppProperties.Cloudinary("", "", ""),
                new AppProperties.Support(""),
                new AppProperties.Database("", "", "", "")
        );
        JwtService jwtService = new JwtService(props);
        String token = jwtService.generateToken("user-1", "STUDENT", "CSE", "A");
        AuthenticatedUser parsed = jwtService.parseToken(token);
        assertEquals("user-1", parsed.userId());
        assertEquals("STUDENT", parsed.role());
        assertEquals("CSE", parsed.branch());
        assertEquals("A", parsed.section());
    }

    @Test
    void generatesValidCertificatePdfWithQr() {
        AppProperties props = new AppProperties(
                new AppProperties.Jwt("secret", 8),
                new AppProperties.Cors("*"),
                new AppProperties.Brevo("", "", ""),
                new AppProperties.Cloudinary("demo-cloud", "", ""),
                new AppProperties.Support(""),
                new AppProperties.Database("", "", "", "")
        );
        CloudinaryService cloudinaryService = new CloudinaryService(props);
        CertificateService certService = new CertificateService(cloudinaryService);

        byte[] pdf = certService.renderPdfBytes(
                new CertificateService.CertificateData(
                        "Alice Student",
                        "Attendance",
                        "KDKCE-2026-123456",
                        "req-1",
                        "B.Tech",
                        "Computer Science and Engineering",
                        "3rd Year",
                        "2025-2026",
                        "5th",
                        88.5,
                        "Scholarship"
                ),
                "https://res.cloudinary.com/demo-cloud/raw/upload/certificates/KDKCE-2026-123456.pdf"
        );

        assertTrue(pdf.length > 5000, "Expected non-trivial PDF size, got " + pdf.length);
        String header = new String(pdf, 0, 5, StandardCharsets.US_ASCII);
        assertEquals("%PDF-", header);
    }

    @Test
    void mapsRequestEntityToFrontendCompatibleDto() {
        UserEntity user = new UserEntity();
        user.setId("u-1");
        user.setName("Alice");
        user.setEmail("alice@student.edu");
        user.setRole("STUDENT");
        user.setBranch("Computer Science and Engineering");
        user.setSection("A");
        user.setPasswordHash("secret-hash");
        user.setOtp("123456");

        RequestEntity req = new RequestEntity();
        req.setId("r-1");
        req.setStudentId("u-1");
        req.setStudent(user);
        req.setType("Bonafide");
        req.setReason("Passport");
        req.setStatus("PENDING");
        req.setCreatedAt(Instant.parse("2026-01-10T10:15:00Z"));
        req.setClassInchargeComment("Verified");

        RequestDtos.RequestResponseDto dto = RequestDtos.RequestResponseDto.fromEntity(req);
        assertEquals("Bonafide", dto.documentType());
        assertEquals("Passport", dto.purpose());
        assertEquals("Verified", dto.classInchargeComments());
        assertNotNull(dto.student());
        assertEquals("Alice", dto.student().name());
    }
}
