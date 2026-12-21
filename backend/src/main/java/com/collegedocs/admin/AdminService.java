package com.collegedocs.admin;

import com.collegedocs.auth.AuthDtos;
import com.collegedocs.auth.UserEntity;
import com.collegedocs.auth.UserRepository;
import com.collegedocs.common.ApiException;
import com.collegedocs.common.Constants;
import com.collegedocs.notification.BrevoEmailService;
import com.collegedocs.request.RequestRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;

@Service
public class AdminService {
    private static final Logger log = LoggerFactory.getLogger(AdminService.class);
    private static final List<String> FACULTY_ROLES = List.of(
            Constants.Role.CLASS_INCHARGE,
            Constants.Role.HOD
    );

    private final UserRepository userRepository;
    private final RequestRepository requestRepository;
    private final BrevoEmailService emailService;

    public AdminService(
            UserRepository userRepository,
            RequestRepository requestRepository,
            BrevoEmailService emailService
    ) {
        this.userRepository = userRepository;
        this.requestRepository = requestRepository;
        this.emailService = emailService;
    }

    @Transactional(readOnly = true)
    public AdminDtos.AdminOverviewDto getOverview() {
        long totalStudents = userRepository.countByRole(Constants.Role.STUDENT);
        long totalFaculty = userRepository.countByRoleIn(FACULTY_ROLES);
        long pendingFaculty = userRepository.countByRoleInAndVerificationStatus(
                FACULTY_ROLES, Constants.VerificationStatus.PENDING);
        long verifiedFaculty = userRepository.countByRoleInAndVerificationStatus(
                FACULTY_ROLES, Constants.VerificationStatus.APPROVED);
        long rejectedFaculty = userRepository.countByRoleInAndVerificationStatus(
                FACULTY_ROLES, Constants.VerificationStatus.REJECTED);
        long totalRequests = requestRepository.count();
        long approvedDocuments = requestRepository.countByStatus(Constants.Status.HOD_APPROVED);

        return new AdminDtos.AdminOverviewDto(
                totalStudents,
                totalFaculty,
                pendingFaculty,
                verifiedFaculty,
                rejectedFaculty,
                totalRequests,
                approvedDocuments
        );
    }

    @Transactional(readOnly = true)
    public List<AuthDtos.UserDto> listFaculty() {
        return userRepository.findByRoleInOrderByCreatedAtDesc(FACULTY_ROLES).stream()
                .sorted(Comparator.comparingInt(this::verificationPriority)
                        .thenComparing(u -> u.getCreatedAt() != null ? u.getCreatedAt() : Instant.EPOCH,
                                Comparator.reverseOrder()))
                .map(AuthDtos.UserDto::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AuthDtos.UserDto> listStudents() {
        return userRepository.findByRoleOrderByCreatedAtDesc(Constants.Role.STUDENT).stream()
                .map(AuthDtos.UserDto::fromEntity)
                .toList();
    }

    @Transactional
    public AuthDtos.UserDto verifyFaculty(String facultyId, AdminDtos.VerifyFacultyRequest req) {
        String targetStatus = req.status() != null ? req.status().trim().toUpperCase() : "";
        if (!Constants.VerificationStatus.APPROVED.equals(targetStatus)
                && !Constants.VerificationStatus.REJECTED.equals(targetStatus)
                && !Constants.VerificationStatus.PENDING.equals(targetStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Status must be APPROVED, REJECTED, or PENDING");
        }

        UserEntity faculty = userRepository.findById(facultyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Faculty account not found"));

        if (!FACULTY_ROLES.contains(faculty.getRole())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Target user is not a Class Incharge or HOD");
        }

        faculty.setVerificationStatus(targetStatus);
        faculty.setVerifiedAt(Constants.VerificationStatus.PENDING.equals(targetStatus) ? null : Instant.now());
        faculty.setVerificationNote(req.note() != null && !req.note().isBlank() ? req.note().trim() : null);

        UserEntity saved = userRepository.save(faculty);

        sendVerificationNotification(saved, targetStatus);

        return AuthDtos.UserDto.fromEntity(saved);
    }

    private void sendVerificationNotification(UserEntity faculty, String targetStatus) {
        String roleLabel = Constants.Role.CLASS_INCHARGE.equals(faculty.getRole()) ? "Class Incharge" : "HOD";
        String name = faculty.getName() != null ? faculty.getName() : "Faculty";
        String remarkLine = faculty.getVerificationNote() != null
                ? "\nAdmin Remark: " + faculty.getVerificationNote() + "\n"
                : "";

        try {
            if (Constants.VerificationStatus.APPROVED.equals(targetStatus)) {
                emailService.sendEmail(
                        faculty.getEmail(),
                        "Faculty Account Verified - CollegeDocs",
                        """
                        Account Verification Approved

                        Dear %s,

                        Congratulations! Your CollegeDocs %s account has been verified and approved by the Administrator.

                        Account Details:
                        - Role: %s
                        - Department / Branch: %s
                        - Employee ID: %s
                        - Verification Status: Verified & Active
                        %s
                        You can now log in to the Faculty Portal and review or approve student document requests.

                        Regards,
                        CollegeDocs Admin Team""".formatted(
                                name,
                                roleLabel,
                                roleLabel,
                                faculty.getBranch() != null ? faculty.getBranch() : "N/A",
                                faculty.getEmployeeId() != null ? faculty.getEmployeeId() : "N/A",
                                remarkLine
                        ),
                        name
                );
            } else if (Constants.VerificationStatus.REJECTED.equals(targetStatus)) {
                emailService.sendEmail(
                        faculty.getEmail(),
                        "Faculty Verification Update - CollegeDocs",
                        """
                        Account Verification Declined

                        Dear %s,

                        We regret to inform you that your CollegeDocs %s registration could not be verified by the Administrator at this time.

                        Account Details:
                        - Role: %s
                        - Department / Branch: %s
                        - Employee ID: %s
                        - Verification Status: Rejected
                        %s
                        If you believe this is a mistake, please contact the college administrator or submit a ticket through CollegeDocs Support.

                        Regards,
                        CollegeDocs Admin Team""".formatted(
                                name,
                                roleLabel,
                                roleLabel,
                                faculty.getBranch() != null ? faculty.getBranch() : "N/A",
                                faculty.getEmployeeId() != null ? faculty.getEmployeeId() : "N/A",
                                remarkLine
                        ),
                        name
                );
            }
        } catch (Exception e) {
            log.error("Failed sending verification email to {}", faculty.getEmail(), e);
        }
    }

    private int verificationPriority(UserEntity u) {
        String s = u.getVerificationStatus() != null ? u.getVerificationStatus() : Constants.VerificationStatus.APPROVED;
        return switch (s) {
            case Constants.VerificationStatus.PENDING -> 0;
            case Constants.VerificationStatus.APPROVED -> 1;
            default -> 2;
        };
    }
}
