package com.collegedocs.auth;

import com.collegedocs.common.ApiException;
import com.collegedocs.common.Constants;
import com.collegedocs.config.AppProperties;
import com.collegedocs.domain.EmailDomainPolicyService;
import com.collegedocs.notification.BrevoEmailService;
import com.collegedocs.security.JwtService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;

@Service
public class AuthService {
    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final SecureRandom RANDOM = new SecureRandom();

    private static final int REGISTRATION_LINK_EXPIRY_MINUTES = 5;

    private final UserRepository userRepository;
    private final PendingRegistrationRepository pendingRegistrationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final BrevoEmailService emailService;
    private final EmailDomainPolicyService domainPolicyService;
    private final AppProperties appProperties;

    public AuthService(
            UserRepository userRepository,
            PendingRegistrationRepository pendingRegistrationRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            BrevoEmailService emailService,
            EmailDomainPolicyService domainPolicyService,
            AppProperties appProperties
    ) {
        this.userRepository = userRepository;
        this.pendingRegistrationRepository = pendingRegistrationRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
        this.domainPolicyService = domainPolicyService;
        this.appProperties = appProperties;
    }

    /** Automatically deletes expired unverified temporary registrations every 60 seconds. */
    @Scheduled(fixedRate = 60_000)
    @Transactional
    public void cleanupExpiredPendingRegistrations() {
        try {
            pendingRegistrationRepository.deleteByExpiresAtBefore(Instant.now());
        } catch (Exception e) {
            log.warn("Failed cleaning expired pending registrations: {}", e.getMessage());
        }
    }

    @Transactional
    public void sendRegistrationVerificationLink(AuthDtos.RegisterRequest req, String originHeader) {
        String cleanEmail = req.email().trim().toLowerCase();

        // Purge expired unverified temporary rows immediately
        pendingRegistrationRepository.deleteByExpiresAtBefore(Instant.now());

        if (userRepository.findByEmail(cleanEmail).isPresent()
                || userRepository.findByEmail(req.email().trim()).isPresent()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "User already exists");
        }

        String role = req.role() != null && !req.role().isBlank() ? req.role() : Constants.Role.STUDENT;
        if (Constants.Role.ADMIN.equals(role)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot self-register as Admin");
        }

        String token = generateVerificationToken();
        String frontendBase = resolveFrontendBaseUrl(originHeader);
        String verifyUrl = frontendBase + "/verify-email?token=" + token;

        PendingRegistrationEntity pending = new PendingRegistrationEntity();
        pending.setEmail(cleanEmail);
        pending.setName(req.name() != null ? req.name().trim() : null);
        pending.setPasswordHash(passwordEncoder.encode(req.password()));
        pending.setRole(role);
        pending.setBranch(blankToNull(req.branch()));
        pending.setSection(blankToNull(req.section()));
        pending.setCollegeId(blankToNull(req.collegeId()));
        pending.setRollNumber(blankToNull(req.rollNumber()));
        pending.setEmployeeId(blankToNull(req.employeeId()));
        pending.setCourse(blankToNull(req.course()));
        pending.setYearOfStudy(blankToNull(req.yearOfStudy()));
        pending.setOtp(null);
        pending.setToken(token);
        pending.setExpiresAt(Instant.now().plus(REGISTRATION_LINK_EXPIRY_MINUTES, ChronoUnit.MINUTES));
        pending.setAttempts(0);
        pending.setCreatedAt(Instant.now());

        pendingRegistrationRepository.save(pending);

        String displayName = pending.getName() != null && !pending.getName().isBlank()
                ? pending.getName()
                : "User";

        // Send verification link — if email delivery fails, transaction rolls back so no stale row remains
        emailService.sendEmail(
                cleanEmail,
                "Verify Your Email - CollegeDocs Registration",
                """
                Confirm Your Email Address

                Dear %s,

                Thank you for registering on CollegeDocs with this email address (%s).

                Click the button below within 5 minutes to verify that this email belongs to you and activate your registration:

                %s

                If you do not verify within 5 minutes, your temporary registration record will be deleted automatically and you will need to register again.

                If you did not request this account, you can safely ignore this email.

                Regards,
                CollegeDocs Team""".formatted(displayName, cleanEmail, verifyUrl),
                displayName
        );
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthDtos.UserDto verifyRegistrationLink(String token) {
        String cleanToken = token != null ? token.trim() : "";
        if (cleanToken.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Verification token is missing.");
        }

        // Delete any expired temporary rows before checking
        pendingRegistrationRepository.deleteByExpiresAtBefore(Instant.now());

        PendingRegistrationEntity pending = pendingRegistrationRepository.findByToken(cleanToken)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST,
                        "This verification link is invalid or has expired (links expire after 5 minutes). Please register again."));

        if (Instant.now().isAfter(pending.getExpiresAt())) {
            pendingRegistrationRepository.delete(pending);
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "This verification link has expired after 5 minutes and your temporary registration was deleted. Please register again.");
        }

        if (userRepository.findByEmail(pending.getEmail()).isPresent()) {
            pendingRegistrationRepository.delete(pending);
            throw new ApiException(HttpStatus.BAD_REQUEST, "This email is already registered. Please log in.");
        }

        // Move user permanently into "User" table, then remove temporary row
        AuthDtos.UserDto saved = finalizeVerifiedRegistration(pending);
        pendingRegistrationRepository.delete(pending);
        return saved;
    }

    private AuthDtos.UserDto finalizeVerifiedRegistration(PendingRegistrationEntity pending) {
        String cleanEmail = pending.getEmail();
        String role = pending.getRole() != null && !pending.getRole().isBlank()
                ? pending.getRole()
                : Constants.Role.STUDENT;
        String emailDomain = domainPolicyService.extractDomain(cleanEmail);
        boolean domainAllowed = domainPolicyService.isEmailAllowed(cleanEmail);
        boolean isFacultyRole = Constants.Role.CLASS_INCHARGE.equals(role)
                || Constants.Role.HOD.equals(role);
        boolean requiresAdminVerification = isFacultyRole || !domainAllowed;

        UserEntity user = new UserEntity();
        user.setName(pending.getName());
        user.setEmail(cleanEmail);
        user.setPasswordHash(pending.getPasswordHash());
        user.setRole(role);
        user.setBranch(pending.getBranch());
        user.setSection(pending.getSection());
        user.setCollegeId(pending.getCollegeId());
        user.setRollNumber(pending.getRollNumber());
        user.setEmployeeId(pending.getEmployeeId());
        user.setCourse(pending.getCourse());
        user.setYearOfStudy(pending.getYearOfStudy());
        user.setEmailDomain(emailDomain);
        user.setDomainUnverified(!domainAllowed);
        user.setVerificationStatus(requiresAdminVerification
                ? Constants.VerificationStatus.PENDING
                : Constants.VerificationStatus.APPROVED);
        if (!domainAllowed) {
            user.setVerificationNote(
                    "Unverified email domain: @" + (emailDomain != null ? emailDomain : "unknown")
                            + " — awaiting Admin/Department verification"
            );
        }

        UserEntity saved = userRepository.save(user);
        sendPostRegistrationEmails(saved, domainAllowed, isFacultyRole);
        return AuthDtos.UserDto.fromEntity(saved);
    }

    @Transactional
    public AuthDtos.UserDto register(AuthDtos.RegisterRequest req) {
        throw new ApiException(HttpStatus.BAD_REQUEST,
                "Email ownership verification is required before registration. Please request a verification OTP first.");
    }

    private void sendPostRegistrationEmails(UserEntity saved, boolean domainAllowed, boolean isFacultyRole) {
        String cleanEmail = saved.getEmail();
        String role = saved.getRole();
        String emailDomain = saved.getEmailDomain();

        if (!domainAllowed) {
            String roleLabel = switch (role) {
                case Constants.Role.CLASS_INCHARGE -> "Class Incharge";
                case Constants.Role.HOD -> "HOD";
                default -> "Student";
            };
            String domainLabel = emailDomain != null ? "@" + emailDomain : cleanEmail;
            try {
                emailService.sendEmail(
                        cleanEmail,
                        "Unverified Email Domain - Contact Admin for Verification",
                        """
                        Registration Verification Required

                        Dear %s,

                        Thank you for registering on CollegeDocs as %s.

                        Your email domain (%s) is not on the list of verified domains configured by the college Administrator.

                        What happens next?
                        - Your registration request has been forwarded to the Admin Panel for review.
                        - Please contact the college Administrator or your Department for login and registration verification.
                        - You will receive an email notification once your account is verified and unlocked.

                        Details Submitted:
                        - Role: %s
                        - Email: %s
                        - Department / Branch: %s
                        %s
                        Regards,
                        CollegeDocs Admin Team""".formatted(
                                saved.getName() != null ? saved.getName() : "User",
                                roleLabel,
                                domainLabel,
                                roleLabel,
                                saved.getEmail(),
                                saved.getBranch() != null ? saved.getBranch() : "N/A",
                                saved.getSection() != null ? "- Section: " + saved.getSection() + "\n" : ""
                        ),
                        saved.getName() != null ? saved.getName() : "User"
                );
            } catch (Exception e) {
                log.error("Unverified domain email failed for {}, user still created", cleanEmail, e);
            }

            // Notify Admin users about the unverified-domain registration request
            for (UserEntity admin : userRepository.findByRole(Constants.Role.ADMIN)) {
                try {
                    emailService.sendEmail(
                            admin.getEmail(),
                            "Unverified Domain Registration Request (" + domainLabel + ")",
                            """
                            Unverified Email Domain Registration Request

                            Dear Admin,

                            A user attempted to register with an unverified email domain (%s) that is not currently allowed under your domain policy.

                            Applicant Details:
                            - Name: %s
                            - Email: %s
                            - Domain: %s
                            - Role: %s
                            - Department / Branch: %s
                            %s
                            Please review and approve or reject this request in the CollegeDocs Admin Portal -> Domains tab.

                            Regards,
                            CollegeDocs System""".formatted(
                                    domainLabel,
                                    saved.getName() != null ? saved.getName() : "N/A",
                                    saved.getEmail(),
                                    domainLabel,
                                    roleLabel,
                                    saved.getBranch() != null ? saved.getBranch() : "N/A",
                                    saved.getSection() != null ? "- Section: " + saved.getSection() + "\n" : ""
                            ),
                            admin.getName() != null ? admin.getName() : "Admin"
                    );
                } catch (Exception e) {
                    log.error("Admin domain notification failed for {}", admin.getEmail(), e);
                }
            }
        } else if (isFacultyRole) {
            String roleLabel = Constants.Role.CLASS_INCHARGE.equals(role) ? "Class Incharge" : "HOD";
            try {
                emailService.sendEmail(
                        cleanEmail,
                        "Registration Received - Pending Admin Verification",
                        """
                        Faculty Registration Received

                        Dear %s,

                        Thank you for registering on CollegeDocs as %s.

                        Your account is currently pending verification by the college Administrator. Once verified, you will receive a confirmation email and can begin reviewing and approving student document requests.

                        Details Submitted:
                        - Role: %s
                        - Department / Branch: %s
                        - Employee ID: %s
                        %s
                        Regards,
                        CollegeDocs Admin Team""".formatted(
                                saved.getName() != null ? saved.getName() : "Faculty",
                                roleLabel,
                                roleLabel,
                                saved.getBranch() != null ? saved.getBranch() : "N/A",
                                saved.getEmployeeId() != null ? saved.getEmployeeId() : "N/A",
                                saved.getSection() != null ? "- Section: " + saved.getSection() + "\n" : ""
                        ),
                        saved.getName() != null ? saved.getName() : "Faculty"
                );
            } catch (Exception e) {
                log.error("Pending verification email failed for {}, user still created", cleanEmail, e);
            }

            // Notify Admin users
            for (UserEntity admin : userRepository.findByRole(Constants.Role.ADMIN)) {
                try {
                    emailService.sendEmail(
                            admin.getEmail(),
                            "New Faculty Registration Awaiting Verification",
                            """
                            New Faculty Registration Awaiting Verification

                            Dear Admin,

                            A new %s account has registered on CollegeDocs and requires your verification before it can approve student requests.

                            Applicant Details:
                            - Name: %s
                            - Email: %s
                            - Role: %s
                            - Department / Branch: %s
                            - Employee ID: %s
                            %s
                            Please log in to the CollegeDocs Admin Portal to verify and approve or reject this request.

                            Regards,
                            CollegeDocs System""".formatted(
                                    roleLabel,
                                    saved.getName() != null ? saved.getName() : "N/A",
                                    saved.getEmail(),
                                    roleLabel,
                                    saved.getBranch() != null ? saved.getBranch() : "N/A",
                                    saved.getEmployeeId() != null ? saved.getEmployeeId() : "N/A",
                                    saved.getSection() != null ? "- Section: " + saved.getSection() + "\n" : ""
                            ),
                            admin.getName() != null ? admin.getName() : "Admin"
                    );
                } catch (Exception e) {
                    log.error("Admin notification email failed for {}", admin.getEmail(), e);
                }
            }
        } else {
            try {
                emailService.sendEmail(
                        cleanEmail,
                        "Registration Successful",
                        "Registration Successful",
                        saved.getName() != null ? saved.getName() : "User"
                );
            } catch (Exception e) {
                log.error("Welcome email failed for {}, user still created", cleanEmail, e);
            }
        }
    }

    @Transactional(readOnly = true)
    public LoginResult login(AuthDtos.LoginRequest req) {
        String cleanEmail = req.email().trim();
        UserEntity user = userRepository.findByEmail(cleanEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }

        if (req.role() != null && !req.role().equals(user.getRole())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid role selected");
        }

        String token = jwtService.generateToken(user.getId(), user.getRole(), user.getBranch(), user.getSection());
        return new LoginResult(token, AuthDtos.UserDto.fromEntity(user));
    }

    @Transactional
    public void sendOtp(AuthDtos.SendOtpRequest req) {
        String cleanEmail = req.email().trim();
        UserEntity user = userRepository.findByEmail(cleanEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid password");
        }

        if (req.role() != null && !req.role().equals(user.getRole())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid role selected");
        }

        String otp = generateSixDigitOtp();
        user.setOtp(otp);
        user.setOtpExpiry(Instant.now().plus(5, ChronoUnit.MINUTES));
        userRepository.save(user);

        emailService.sendEmail(
                cleanEmail,
                "Your OTP Code",
                "Your OTP is: " + otp + " It Expires In 5 Minutes",
                user.getName() != null ? user.getName() : "User"
        );
    }

    @Transactional
    public LoginResult verifyOtp(AuthDtos.VerifyOtpRequest req) {
        String cleanEmail = req.email().trim();
        UserEntity user = userRepository.findByEmail(cleanEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid request"));

        if (user.getOtp() == null || user.getOtpExpiry() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid request");
        }

        if (!user.getOtp().equals(req.otp().trim())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid OTP");
        }

        if (Instant.now().isAfter(user.getOtpExpiry())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OTP expired");
        }

        user.setOtp(null);
        user.setOtpExpiry(null);
        userRepository.save(user);

        String token = jwtService.generateToken(user.getId(), user.getRole(), user.getBranch(), user.getSection());
        return new LoginResult(token, AuthDtos.UserDto.fromEntity(user));
    }

    @Transactional
    public void forgotPassword(AuthDtos.ForgotPasswordRequest req) {
        String cleanEmail = req.email().trim();
        UserEntity user = userRepository.findByEmail(cleanEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        String otp = generateSixDigitOtp();
        user.setOtp(otp);
        user.setOtpExpiry(Instant.now().plus(5, ChronoUnit.MINUTES));
        userRepository.save(user);

        emailService.sendEmail(
                cleanEmail,
                "Reset Password OTP",
                "OTP: " + otp,
                user.getName() != null ? user.getName() : "User"
        );
    }

    @Transactional
    public void resetPassword(AuthDtos.ResetPasswordRequest req) {
        String cleanEmail = req.email().trim();
        UserEntity user = userRepository.findByEmail(cleanEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid OTP"));

        if (user.getOtp() == null || !user.getOtp().equals(req.otp().trim())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid OTP");
        }

        if (user.getOtpExpiry() != null && Instant.now().isAfter(user.getOtpExpiry())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OTP expired");
        }

        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        user.setOtp(null);
        user.setOtpExpiry(null);
        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public AuthDtos.UserDto getMe(String userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        return AuthDtos.UserDto.fromEntity(user);
    }

    private String generateSixDigitOtp() {
        return String.valueOf(100000 + RANDOM.nextInt(900000));
    }

    private String generateVerificationToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String resolveFrontendBaseUrl(String originHeader) {
        String originsProp = appProperties.cors() != null && appProperties.cors().allowedOrigins() != null
                ? appProperties.cors().allowedOrigins()
                : "https://college-docs2.vercel.app,http://localhost:5173";
        List<String> allowed = Arrays.stream(originsProp.split(","))
                .map(String::trim)
                .map(s -> s.replaceAll("/+$", ""))
                .filter(s -> !s.isEmpty())
                .toList();

        if (originHeader != null && !originHeader.isBlank()) {
            String normalizedOrigin = originHeader.trim().replaceAll("/+$", "");
            if (allowed.contains(normalizedOrigin)) {
                return normalizedOrigin;
            }
        }
        return allowed.isEmpty() ? "https://college-docs2.vercel.app" : allowed.get(0);
    }

    private String blankToNull(String val) {
        return val == null || val.isBlank() ? null : val.trim();
    }

    public record LoginResult(String token, AuthDtos.UserDto user) {}
}
