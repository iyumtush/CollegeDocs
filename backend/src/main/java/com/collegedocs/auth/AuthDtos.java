package com.collegedocs.auth;

import jakarta.validation.constraints.NotBlank;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            String name,
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Password is required") String password,
            String role,
            String branch,
            String section,
            String collegeId,
            String rollNumber,
            String employeeId,
            String course,
            String yearOfStudy
    ) {}

    public record VerifyRegistrationOtpRequest(
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Verification code is required") String otp
    ) {}

    public record LoginRequest(
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Password is required") String password,
            String role
    ) {}

    public record SendOtpRequest(
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Password is required") String password,
            String role
    ) {}

    public record VerifyOtpRequest(
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "OTP is required") String otp
    ) {}

    public record ForgotPasswordRequest(
            @NotBlank(message = "Email is required") String email
    ) {}

    public record ResetPasswordRequest(
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "OTP is required") String otp,
            @NotBlank(message = "New password is required") String newPassword
    ) {}

    public record UserDto(
            String id,
            String name,
            String email,
            String role,
            String branch,
            String section,
            String collegeId,
            String rollNumber,
            String employeeId,
            String course,
            String yearOfStudy,
            String verificationStatus,
            String verifiedAt,
            String verificationNote,
            boolean domainUnverified,
            String emailDomain,
            String createdAt
    ) {
        public static UserDto fromEntity(UserEntity user) {
            return new UserDto(
                    user.getId(),
                    user.getName(),
                    user.getEmail(),
                    user.getRole(),
                    user.getBranch(),
                    user.getSection(),
                    user.getCollegeId(),
                    user.getRollNumber(),
                    user.getEmployeeId(),
                    user.getCourse(),
                    user.getYearOfStudy(),
                    user.getVerificationStatus() != null ? user.getVerificationStatus() : "APPROVED",
                    user.getVerifiedAt() != null ? user.getVerifiedAt().toString() : null,
                    user.getVerificationNote(),
                    user.isDomainUnverified(),
                    user.getEmailDomain(),
                    user.getCreatedAt() != null ? user.getCreatedAt().toString() : null
            );
        }
    }
}
