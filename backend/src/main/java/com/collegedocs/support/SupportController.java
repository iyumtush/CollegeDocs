package com.collegedocs.support;

import com.collegedocs.config.AppProperties;
import com.collegedocs.notification.BrevoEmailService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/support")
public class SupportController {
    private final BrevoEmailService emailService;
    private final AppProperties.Support supportConfig;

    public SupportController(BrevoEmailService emailService, AppProperties props) {
        this.emailService = emailService;
        this.supportConfig = props.support();
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> submitSupport(@RequestBody SupportRequestDto body) {
        if (isBlank(body.name()) || isBlank(body.email()) || isBlank(body.title()) || isBlank(body.description())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "All required fields must be provided"
            ));
        }

        String supportEmail = supportConfig != null ? supportConfig.email() : null;
        if (isBlank(supportEmail)) {
            return ResponseEntity.internalServerError().body(Map.of(
                    "success", false,
                    "message", "SUPPORT_EMAIL environment variable is not configured"
            ));
        }

        String screenshotLine = !isBlank(body.screenshotUrl())
                ? "Screenshot: " + body.screenshotUrl()
                : "No screenshot attached";

        String content = """
                New Support Request Received

                Name: %s
                Email: %s
                Issue Title: %s

                Description:
                %s

                %s
                """.formatted(body.name(), body.email(), body.title(), body.description(), screenshotLine);

        emailService.sendEmail(supportEmail, "Support Request: " + body.title(), content, "Support Team");

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Support request submitted successfully"
        ));
    }

    private boolean isBlank(String val) {
        return val == null || val.isBlank();
    }
}
