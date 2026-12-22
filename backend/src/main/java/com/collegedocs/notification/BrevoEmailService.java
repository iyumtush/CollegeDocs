package com.collegedocs.notification;

import com.collegedocs.common.ApiException;
import com.collegedocs.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class BrevoEmailService {
    private static final Logger log = LoggerFactory.getLogger(BrevoEmailService.class);
    private static final String BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
    private static final Pattern OTP_PATTERN = Pattern.compile("\\b\\d{6}\\b");
    private static final Pattern URL_PATTERN = Pattern.compile("https?://\\S+");

    private final RestClient restClient;
    private final AppProperties.Brevo brevoConfig;

    public BrevoEmailService(AppProperties props) {
        this.restClient = RestClient.create();
        this.brevoConfig = props.brevo();
    }

    public void sendEmail(String to, String subject, String text, String name) {
        String apiKey = clean(brevoConfig != null ? brevoConfig.apiKey() : null);
        if (apiKey.isEmpty() || apiKey.toLowerCase().contains("your-brevo-api-key")) {
            log.error("BREVO_API_KEY is missing or still a placeholder; cannot send email '{}' to {}", subject, to);
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Email service is not configured. Set a valid BREVO_API_KEY in backend environment variables.");
        }

        String senderEmail = clean(brevoConfig.senderEmail());
        if (senderEmail.isEmpty()) {
            senderEmail = "noreply.collegedocs@gmail.com";
        }
        String senderName = clean(brevoConfig.senderName());
        if (senderName.isEmpty()) {
            senderName = "CollegeDocs";
        }
        String recipientName = name != null && !name.isBlank() ? name : "User";

        String htmlContent = buildHtmlContent(subject, text, recipientName);

        Map<String, Object> payload = Map.of(
                "sender", Map.of("name", senderName, "email", senderEmail),
                "to", List.of(Map.of("email", to, "name", recipientName)),
                "subject", subject,
                "htmlContent", htmlContent
        );

        try {
            var response = restClient.post()
                    .uri(BREVO_ENDPOINT)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .header("api-key", apiKey)
                    .body(payload)
                    .retrieve()
                    .toEntity(String.class);

            log.info("Email sent via Brevo to {} ({}) status={} sender={} body={}",
                    to, subject, response.getStatusCode(), senderEmail, response.getBody());
        } catch (RestClientResponseException ex) {
            log.error("Brevo API rejected email to {} ({}) sender={} status={} body={}",
                    to, subject, senderEmail, ex.getStatusCode(), ex.getResponseBodyAsString());
            throw new ApiException(HttpStatus.BAD_GATEWAY,
                    "Brevo email failed (" + ex.getStatusCode().value() + "): " + ex.getResponseBodyAsString());
        } catch (Exception ex) {
            log.error("Brevo email request failed for {} ({})", to, subject, ex);
            throw new ApiException(HttpStatus.BAD_GATEWAY,
                    "Failed to reach email provider: " + ex.getMessage());
        }
    }

    private String clean(String value) {
        if (value == null) return "";
        String trimmed = value.trim();
        if (trimmed.length() >= 2
                && ((trimmed.startsWith("\"") && trimmed.endsWith("\""))
                || (trimmed.startsWith("'") && trimmed.endsWith("'")))) {
            trimmed = trimmed.substring(1, trimmed.length() - 1).trim();
        }
        return trimmed;
    }

    private String buildHtmlContent(String subject, String text, String name) {
        String lowerSubject = subject != null ? subject.toLowerCase() : "";
        boolean isOtpEmail = lowerSubject.contains("otp");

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
            boolean isVerifyEmail = lowerSubject.contains("verify your email");
            String buttonLabel = isVerifyEmail ? "Verify Email Address" : "Download Certificate";
            String buttonHtml = certificateUrl.isEmpty() ? "" : """
                    <div style="text-align:center;margin-top:20px;">
                      <a href="%s" target="_blank" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:8px;font-weight:bold;">
                        %s
                      </a>
                    </div>
                    %s
                    """.formatted(
                    escapeHtml(certificateUrl),
                    buttonLabel,
                    isVerifyEmail
                            ? """
                              <p style="font-size:12px;color:#6b7280;margin-top:16px;word-break:break-all;">
                                If the button doesn&apos;t work, copy and paste this link into your browser:<br />
                                <a href="%s" style="color:#2563eb;">%s</a>
                              </p>
                              """.formatted(escapeHtml(certificateUrl), escapeHtml(certificateUrl))
                            : ""
            );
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
