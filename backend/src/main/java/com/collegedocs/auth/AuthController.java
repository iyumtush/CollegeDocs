package com.collegedocs.auth;

import com.collegedocs.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping({"/register", "/register/send-link"})
    public ResponseEntity<Map<String, Object>> sendRegistrationLink(
            @Valid @RequestBody AuthDtos.RegisterRequest request,
            @RequestHeader(value = "Origin", required = false) String origin
    ) {
        authService.sendRegistrationVerificationLink(request, origin);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(Map.of(
                "message", "Verification link sent to " + request.email().trim()
                        + ". Click the link within 5 minutes to verify your email and complete registration."
        ));
    }

    @GetMapping("/register/verify-link")
    public ResponseEntity<Map<String, Object>> verifyRegistrationLink(@RequestParam("token") String token) {
        AuthDtos.UserDto user = authService.verifyRegistrationLink(token);
        String msg;
        if (user.domainUnverified()) {
            String domainLabel = user.emailDomain() != null ? "@" + user.emailDomain() : "your email domain";
            msg = "Email verified! However, your email domain (" + domainLabel + ") is not on the verified list. Your request has been sent to the Admin Panel — please contact the Admin or College Department for login and registration verification.";
        } else if ("PENDING".equals(user.verificationStatus())) {
            msg = "Email verified! Your faculty account has been sent to the Admin Panel for verification. You will be notified by email once approved.";
        } else {
            msg = "Email verified! Your account is now permanently registered and ready to use.";
        }
        return ResponseEntity.ok(Map.of(
                "message", msg,
                "domainUnverified", user.domainUnverified(),
                "verificationStatus", user.verificationStatus(),
                "emailDomain", user.emailDomain() != null ? user.emailDomain() : "",
                "role", user.role() != null ? user.role() : "STUDENT",
                "email", user.email() != null ? user.email() : "",
                "user", user
        ));
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@Valid @RequestBody AuthDtos.LoginRequest request) {
        AuthService.LoginResult result = authService.login(request);
        return ResponseEntity.ok(Map.of(
                "message", "Login successful",
                "token", result.token(),
                "user", result.user()
        ));
    }

    @PostMapping("/send-otp")
    public ResponseEntity<Map<String, Object>> sendOtp(@Valid @RequestBody AuthDtos.SendOtpRequest request) {
        authService.sendOtp(request);
        return ResponseEntity.ok(Map.of("message", "OTP sent successfully"));
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<Map<String, Object>> verifyOtp(@Valid @RequestBody AuthDtos.VerifyOtpRequest request) {
        AuthService.LoginResult result = authService.verifyOtp(request);
        return ResponseEntity.ok(Map.of(
                "message", "Login successful",
                "token", result.token(),
                "user", result.user()
        ));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Map<String, Object>> forgotPassword(@Valid @RequestBody AuthDtos.ForgotPasswordRequest request) {
        authService.forgotPassword(request);
        return ResponseEntity.ok(Map.of("message", "OTP sent"));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Map<String, Object>> resetPassword(@Valid @RequestBody AuthDtos.ResetPasswordRequest request) {
        authService.resetPassword(request);
        return ResponseEntity.ok(Map.of("message", "Password updated"));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(@AuthenticationPrincipal AuthenticatedUser principal) {
        AuthDtos.UserDto user = authService.getMe(principal.userId());
        return ResponseEntity.ok(Map.of("user", user));
    }
}
