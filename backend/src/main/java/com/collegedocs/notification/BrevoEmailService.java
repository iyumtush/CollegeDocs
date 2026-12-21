package com.collegedocs.notification;

import com.collegedocs.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class BrevoEmailService {
    private static final Logger log = LoggerFactory.getLogger(BrevoEmailService.class);
    private static final String BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
    private static final Pattern OTP_PATTERN = Pattern.compile("\\d{6}");
    private static final Pattern URL_PATTERN = Pattern.compile("https?://\\S+");

    private final RestClient restClient;
    private final AppProperties.Brevo brevoConfig;

    public BrevoEmailService(AppProperties props) {
        this.restClient = RestClient.create();
        this.brevoConfig = props.brevo();
    }

    public void sendEmail(String to, String subject, String text, String name) {
        String apiKey = brevoConfig != null ? brevoConfig.apiKey() : null;
        if (apiKey == null || apiKey.isBlank()) {
            log.warn("BREVO_API_KEY is not configured; skipping email to {} with subject '{}'", to, subject);
            return;
        }

        String senderEmail = brevoConfig.senderEmail() != null && !brevoConfig.senderEmail().isBlank()
                ? brevoConfig.senderEmail()
                : "noreply.collegedocs@gmail.com";
        String senderName = brevoConfig.senderName() != null && !brevoConfig.senderName().isBlank()
                ? brevoConfig.senderName()
                : "CollegeDocs";
        String recipientName = name != null && !name.isBlank() ? name : "User";

        String htmlContent = buildHtmlContent(subject, text, recipientName);

        Map<String, Object> payload = Map.of(
                "sender", Map.of("name", senderName, "email", senderEmail),
                "to", List.of(Map.of("email", to, "name", recipientName)),
                "subject", subject,
                "htmlContent", htmlContent
        );

        restClient.post()
                .uri(BREVO_ENDPOINT)
                .contentType(MediaType.APPLICATION_JSON)
                .header("api-key", apiKey)
                .body(payload)
                .retrieve()
                .toBodilessEntity();

        log.info("Email sent via Brevo to {} ({})", to, subject);
    }

    private String buildHtmlContent(String subject, String text, String name) {
        String lowerSubject = subject != null ? subject.toLowerCase() : "";
        boolean isOtpEmail = lowerSubject.contains("otp") || lowerSubject.contains("verification");

        String otp = "";
        if (isOtpEmail && text != null) {
            Matcher otpMatcher = OTP_PATTERN.matcher(text);
            if (otpMatcher.find()) {
                otp = otpMatcher.group();
            }
        }

        String safeText = text != null ? escapeHtml(text) : "";
        String certificateUrl = "";
        String displayText = safeText;
        if (text != null) {
            Matcher urlMatcher = URL_PATTERN.matcher(text);
            if (urlMatcher.find()) {
                certificateUrl = urlMatcher.group();
                displayText = escapeHtml(text.replace(certificateUrl, ""));
            }
        }

        String bodyBlock;
        if (!otp.isEmpty()) {
            bodyBlock = """
                    <p><strong>Your One-Time Password (OTP) is:</strong></p>
                    <div style="font-size:42px;font-weight:700;letter-spacing:8px;text-align:center;background:#f3f4f6;padding:20px;border-radius:8px;margin:20px 0;">
                      %s
                    </div>
                    <p>This OTP will expire in <b>5 minutes</b>.</p>
                    """.formatted(otp);
        } else {
            String buttonHtml = certificateUrl.isEmpty() ? "" : """
                    <div style="text-align:center;margin-top:20px;">
                      <a href="%s" target="_blank" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:bold;">
                        Download Certificate
                      </a>
                    </div>
                    """.formatted(escapeHtml(certificateUrl));
            bodyBlock = """
                    <div style="background:#f8fafc;border-left:4px solid #2563eb;padding:16px;border-radius:8px;margin:20px 0;line-height:1.7;white-space:pre-line;">
                      %s
                    </div>
                    %s
                    """.formatted(displayText, buttonHtml);
        }

        return """
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px;">
                  <div style="background:#2563eb;color:white;padding:15px;border-radius:8px 8px 0 0;">
                    <h2 style="margin:0;">CollegeDocs Notification Center</h2>
                  </div>
                  <div style="border:1px solid #e5e7eb;padding:30px;border-radius:0 0 8px 8px;">
                    <h3 style="margin-top:0;">Hello, %s</h3>
                    <p style="color:#6b7280;margin-bottom:20px;">
                      This is an automated notification from CollegeDocs.
                    </p>
                    %s
                    <hr style="margin:20px 0;" />
                    <p style="font-size:12px;color:#6b7280;">
                      &copy; CollegeDocs - College Document Management System
                    </p>
                  </div>
                </div>
                """.formatted(escapeHtml(name), bodyBlock);
    }

    private String escapeHtml(String input) {
        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
