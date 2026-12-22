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

    @PostMapping("/register/send-otp")
    public ResponseEntity<Map<String, Object>> sendRegistrationOtp(@Valid @RequestBody AuthDtos.RegisterRequest request) {
        authService.sendRegistrationOtp(request);
        return ResponseEntity.ok(Map.of(
                "message", "Verification code sent to " + request.email().trim()
                        + ". Enter the 6-digit code to verify your email and complete registration."
        ));
    }

    @PostMapping("/register/verify-otp")
    public ResponseEntity<Map<String, Object>> verifyRegistrationOtp(
            @Valid @RequestBody AuthDtos.VerifyRegistrationOtpRequest request
    ) {
        AuthDtos.UserDto user = authService.verifyRegistrationOtp(request);
        String msg;
        if (user.domainUnverified()) {
            String domainLabel = user.emailDomain() != null ? "@" + user.emailDomain() : "your email domain";
            msg = "Email verified! Your email domain (" + domainLabel + ") is not on the verified list, so your request has been sent to the Admin Panel. Please contact the Admin or College Department for login and registration verification.";
        } else if ("PENDING".equals(user.verificationStatus())) {
            msg = "Email verified! Your faculty account has been sent to the Admin Panel for verification. You will be notified by email once approved.";
        } else {
            msg = "Email verified and registration successful! You can now log in.";
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", msg,
                "domainUnverified", user.domainUnverified(),
                "verificationStatus", user.verificationStatus(),
                "user", user
        ));
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@Valid @RequestBody AuthDtos.RegisterRequest request) {
        AuthDtos.UserDto user = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", "Registration successful",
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
