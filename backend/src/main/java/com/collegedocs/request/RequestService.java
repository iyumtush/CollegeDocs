package com.collegedocs.request;

import com.collegedocs.auth.UserEntity;
import com.collegedocs.auth.UserRepository;
import com.collegedocs.certificate.CertificateService;
import com.collegedocs.common.ApiException;
import com.collegedocs.common.Constants;
import com.collegedocs.notification.BrevoEmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Year;
import java.util.List;
import org.springframework.web.client.RestClient;

@Service
public class RequestService {
    private static final Logger log = LoggerFactory.getLogger(RequestService.class);

    private final RequestRepository requestRepository;
    private final UserRepository userRepository;
    private final BrevoEmailService emailService;
    private final CertificateService certificateService;

    public RequestService(
            RequestRepository requestRepository,
            UserRepository userRepository,
            BrevoEmailService emailService,
            CertificateService certificateService
    ) {
        this.requestRepository = requestRepository;
        this.userRepository = userRepository;
        this.emailService = emailService;
        this.certificateService = certificateService;
    }

    @Transactional(readOnly = true)
    public List<RequestDtos.RequestResponseDto> getRequestsForUser(String userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        List<RequestEntity> results = switch (user.getRole()) {
            case Constants.Role.STUDENT -> requestRepository.findByStudentIdOrderByCreatedAtDesc(user.getId());
            case Constants.Role.CLASS_INCHARGE -> requestRepository
                    .findByBranchAndSectionOrderByCreatedAtDesc(user.getBranch(), user.getSection());
            case Constants.Role.HOD -> requestRepository.findByBranchOrderByCreatedAtDesc(user.getBranch());
            default -> List.of();
        };

        return results.stream().map(RequestDtos.RequestResponseDto::fromEntity).toList();
    }

    @Transactional
    public RequestDtos.RequestResponseDto createRequest(String userId, RequestDtos.CreateRequestDto dto) {
        if (isBlank(dto.documentType()) || isBlank(dto.purpose()) || isBlank(dto.course())
                || isBlank(dto.yearOfStudy()) || isBlank(dto.academicSession()) || isBlank(dto.semester())) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Document type, purpose, course, year of study, academic session and semester are required");
        }

        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        if (Constants.Role.STUDENT.equals(user.getRole())) {
            String verification = user.getVerificationStatus() != null
                    ? user.getVerificationStatus()
                    : Constants.VerificationStatus.APPROVED;
            if (!Constants.VerificationStatus.APPROVED.equals(verification)) {
                String domainLabel = user.getEmailDomain() != null && !user.getEmailDomain().isBlank()
                        ? " (@" + user.getEmailDomain() + ")"
                        : "";
                if (user.isDomainUnverified()) {
                    throw new ApiException(HttpStatus.FORBIDDEN,
                            "Your email domain" + domainLabel + " is not verified. Please contact the Admin or College Department for registration verification before submitting requests.");
                }
                throw new ApiException(HttpStatus.FORBIDDEN,
                        "Your account is pending Admin verification. Please contact the Admin or College Department.");
            }
        }

        if (isBlank(user.getBranch()) || isBlank(user.getSection())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "User branch or section not set");
        }

        String formattedType = toTitleCase(dto.documentType().trim());

        RequestEntity entity = new RequestEntity();
        entity.setType(formattedType);
        entity.setReason(dto.purpose().trim());
        entity.setBranch(user.getBranch());
        entity.setSection(user.getSection());
        entity.setStudentId(user.getId());
        entity.setStudent(user);
        entity.setStatus(Constants.Status.PENDING);
        entity.setCourse(dto.course().trim());
        entity.setYearOfStudy(dto.yearOfStudy().trim());
        entity.setAcademicSession(dto.academicSession().trim());
        entity.setSemester(dto.semester().trim());

        RequestEntity saved = requestRepository.save(entity);

        // Notify verified Class Incharge(s)
        List<UserEntity> ciUsers = userRepository.findByRoleAndBranchAndSection(
                Constants.Role.CLASS_INCHARGE, user.getBranch(), user.getSection()
        ).stream()
                .filter(ci -> Constants.VerificationStatus.APPROVED.equals(
                        ci.getVerificationStatus() != null ? ci.getVerificationStatus() : Constants.VerificationStatus.APPROVED
                ))
                .toList();
        for (UserEntity ci : ciUsers) {
            safeSendEmail(
                    ci.getEmail(),
                    "New Request Submission Notification",
                    """
                    New Request Submission Notification

                    Dear Faculty,

                    A new request has been submitted through CollegeDocs.

                    Request Details:

                    - Document Type: %s Certificate
                    - Purpose: %s
                    - Course: %s
                    - Current Year: %s
                    - Academic Session: %s
                    - Current Semester: %s

                    Kindly log in to the CollegeDocs portal to review and take the necessary action.

                    Regards,
                    CollegeDocs Team""".formatted(
                            dto.documentType(), dto.purpose(), dto.course(),
                            dto.yearOfStudy(), dto.academicSession(), dto.semester()
                    ),
                    ci.getName() != null ? ci.getName() : "Faculty"
            );
        }

        // Notify Student
        safeSendEmail(
                user.getEmail(),
                "Request Submitted Successfully",
                """
                Request Submission Confirmation

                Dear Student,

                Your request has been submitted successfully through CollegeDocs.

                Request Details:

                - Document Type: %s Certificate
                - Purpose: %s
                - Course: %s
                - Current Year: %s
                - Academic Session: %s
                - Current Semester: %s
                - Current Status: Pending

                Your request is currently under review by the Class Incharge.

                Regards,
                CollegeDocs Team""".formatted(
                        dto.documentType(), dto.purpose(), dto.course(),
                        dto.yearOfStudy(), dto.academicSession(), dto.semester()
                ),
                user.getName() != null ? user.getName() : "Student"
        );

        return RequestDtos.RequestResponseDto.fromEntity(saved);
    }

    @Transactional
    public RequestDtos.RequestResponseDto updateRequest(String userId, String requestId, RequestDtos.UpdateRequestDto dto) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        RequestEntity request = requestRepository.findById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Request not found"));

        String newStatus = request.getStatus();

        if (Constants.Role.CLASS_INCHARGE.equals(user.getRole()) || Constants.Role.HOD.equals(user.getRole())) {
            String verification = user.getVerificationStatus() != null
                    ? user.getVerificationStatus()
                    : Constants.VerificationStatus.APPROVED;
            if (Constants.VerificationStatus.PENDING.equals(verification)) {
                throw new ApiException(HttpStatus.FORBIDDEN,
                        "Your account is pending Admin verification. You cannot process requests until verified.");
            }
            if (Constants.VerificationStatus.REJECTED.equals(verification)) {
                throw new ApiException(HttpStatus.FORBIDDEN,
                        "Your account verification was rejected by Admin. Please contact support.");
            }
        }

        if (Constants.Role.CLASS_INCHARGE.equals(user.getRole())) {
            if (!Constants.Status.PENDING.equals(request.getStatus())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Already processed");
            }
            newStatus = Constants.Status.CLASS_INCHARGE_APPROVED;
            if (!isBlank(dto.classInchargeComment())) {
                request.setClassInchargeComment(dto.classInchargeComment().trim());
            }
        } else if (Constants.Role.HOD.equals(user.getRole())) {
            if (!Constants.Status.CLASS_INCHARGE_APPROVED.equals(request.getStatus())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Not ready for HOD approval");
            }
            newStatus = Constants.Status.HOD_APPROVED;
            if (!isBlank(dto.hodComment())) {
                request.setHodComment(dto.hodComment().trim());
            }
        }

        if (Constants.Status.REJECTED.equals(dto.status())) {
            newStatus = Constants.Status.REJECTED;
        }

        if (Constants.Role.CLASS_INCHARGE.equals(user.getRole())
                && Constants.Status.CLASS_INCHARGE_APPROVED.equals(newStatus)
                && request.getType().toUpperCase().contains("ATTENDANCE")) {
            if (dto.attendancePercentage() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Attendance percentage is required");
            }
            request.setAttendancePercentage(dto.attendancePercentage());
        }

        request.setStatus(newStatus);
        RequestEntity updated = requestRepository.save(request);

        UserEntity student = userRepository.findById(request.getStudentId()).orElse(null);

        if (Constants.Status.CLASS_INCHARGE_APPROVED.equals(newStatus)) {
            List<UserEntity> hods = userRepository.findByRoleAndBranch(Constants.Role.HOD, request.getBranch()).stream()
                    .filter(hod -> Constants.VerificationStatus.APPROVED.equals(
                            hod.getVerificationStatus() != null ? hod.getVerificationStatus() : Constants.VerificationStatus.APPROVED
                    ))
                    .toList();
            String attLine = updated.getAttendancePercentage() != null
                    ? "- Attendance Percentage: " + updated.getAttendancePercentage() + "%\n"
                    : "";
            for (UserEntity hod : hods) {
                safeSendEmail(
                        hod.getEmail(),
                        "Request Pending for Approval",
                        """
                        Request Pending for Approval

                        Dear HOD,

                        A request has been reviewed and approved by the Class Incharge and is now pending for your approval.

                        Request Details:

                        - Document Type: %s Certificate
                        - Purpose: %s
                        - Course: %s
                        - Current Year: %s
                        - Academic Session: %s
                        - Current Semester: %s
                        %s- Current Status: Waiting for HOD Approval

                        Please log in to the CollegeDocs portal to review and proceed with the approval process.

                        Regards,
                        CollegeDocs Team""".formatted(
                                request.getType(), request.getReason(), request.getCourse(),
                                request.getYearOfStudy(), request.getAcademicSession(),
                                request.getSemester(), attLine
                        ),
                        hod.getName() != null ? hod.getName() : "HOD"
                );
            }

            if (student != null) {
                safeSendEmail(
                        student.getEmail(),
                        "Request Approved by Class Incharge",
                        """
                        Request Approved by Class Incharge

                        Dear Student,

                        Your request has been approved by the Class Incharge and forwarded for final approval.

                        Request Details:

                        - Document Type: %s Certificate
                        - Current Status: Approved by Class Incharge

                        You will receive another notification once the HOD completes the final approval process.

                        Regards,
                        CollegeDocs Team""".formatted(request.getType()),
                        student.getName() != null ? student.getName() : "Student"
                );
            }
        } else if (Constants.Status.HOD_APPROVED.equals(newStatus)) {
            String certificateId = "KDKCE-" + Year.now().getValue() + "-" + System.currentTimeMillis();
            String certificateUrl = null;

            if (student != null) {
                try {
                    certificateUrl = certificateService.generateAndUpload(
                            new CertificateService.CertificateData(
                                    student.getName() != null ? student.getName() : "Student",
                                    request.getType(),
                                    certificateId,
                                    request.getId(),
                                    request.getCourse(),
                                    student.getBranch(),
                                    request.getYearOfStudy(),
                                    request.getAcademicSession(),
                                    request.getSemester(),
                                    updated.getAttendancePercentage(),
                                    request.getReason()
                            )
                    );
                    updated.setCertificateId(certificateId);
                    if (certificateUrl != null && !certificateUrl.isBlank()) {
                        updated.setCertificateUrl(certificateUrl);
                    }
                    updated = requestRepository.save(updated);
                } catch (Exception pdfErr) {
                    log.error("PDF generation/upload failed for request {}", request.getId(), pdfErr);
                }

                String urlLine = certificateUrl != null ? certificateUrl + "\n" : "";
                safeSendEmail(
                        student.getEmail(),
                        "Request Approved",
                        """
                        Request Approved

                        Dear Student,

                        We are pleased to inform you that your request has been approved successfully.

                        Request Details:

                        - Document Type: %s Certificate
                        - Course: %s
                        - Current Year: %s
                        - Current Semester: %s
                        - Academic Session: %s
                        - Current Status: Approved
                        - Certificate ID: %s

                        Your certificate is now ready for download.

                        %s
                        Please log in to the CollegeDocs portal for further actions and status tracking.

                        Regards,
                        CollegeDocs Team""".formatted(
                                request.getType(),
                                nonNull(request.getCourse()),
                                nonNull(request.getYearOfStudy()),
                                nonNull(request.getSemester()),
                                nonNull(request.getAcademicSession()),
                                certificateId,
                                urlLine
                        ),
                        student.getName() != null ? student.getName() : "Student"
                );
            }
        } else if (Constants.Status.REJECTED.equals(newStatus) && student != null) {
            safeSendEmail(
                    student.getEmail(),
                    "Request Rejected",
                    """
                    Request Rejected

                    Dear Student,

                    We regret to inform you that your request has been rejected.

                    Request Details:

                    - Document Type: %s Certificate
                    - Current Status: Rejected

                    Please log in to the CollegeDocs portal for further details regarding your request.

                    Regards,
                    CollegeDocs Team""".formatted(request.getType()),
                    student.getName() != null ? student.getName() : "Student"
            );
        }

        return RequestDtos.RequestResponseDto.fromEntity(updated);
    }

    @Transactional(readOnly = true)
    public CertificateDownload downloadCertificate(String userId, String requestId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        RequestEntity request = requestRepository.findById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Request not found"));

        boolean authorized = Constants.Role.ADMIN.equals(user.getRole())
                || request.getStudentId().equals(user.getId())
                || (Constants.Role.HOD.equals(user.getRole()) && user.getBranch() != null && user.getBranch().equals(request.getBranch()))
                || (Constants.Role.CLASS_INCHARGE.equals(user.getRole())
                    && user.getBranch() != null && user.getBranch().equals(request.getBranch())
                    && user.getSection() != null && user.getSection().equals(request.getSection()));

        if (!authorized) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Not authorized to download this certificate");
        }

        if (!Constants.Status.HOD_APPROVED.equals(request.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Certificate is not yet approved");
        }

        String rawId = request.getCertificateId() != null && !request.getCertificateId().isBlank()
                ? request.getCertificateId()
                : "CollegeDocs-" + request.getId().substring(0, Math.min(8, request.getId().length()));
        String safeName = rawId.replaceAll("[^A-Za-z0-9._-]", "_");
        String filename = safeName.toLowerCase().endsWith(".pdf") ? safeName : safeName + ".pdf";

        byte[] pdfBytes = null;
        if (request.getCertificateUrl() != null && !request.getCertificateUrl().isBlank()) {
            try {
                pdfBytes = RestClient.create()
                        .get()
                        .uri(request.getCertificateUrl())
                        .retrieve()
                        .body(byte[].class);
            } catch (Exception e) {
                log.warn("Could not fetch stored certificate URL for {}; regenerating PDF", requestId, e);
            }
        }

        if (pdfBytes == null || pdfBytes.length < 5) {
            UserEntity student = userRepository.findById(request.getStudentId()).orElse(null);
            String studentName = student != null && student.getName() != null ? student.getName() : "Student";
            String branch = student != null ? student.getBranch() : request.getBranch();
            pdfBytes = certificateService.renderPdfBytes(
                    new CertificateService.CertificateData(
                            studentName,
                            request.getType(),
                            rawId,
                            request.getId(),
                            request.getCourse(),
                            branch,
                            request.getYearOfStudy(),
                            request.getAcademicSession(),
                            request.getSemester(),
                            request.getAttendancePercentage(),
                            request.getReason()
                    ),
                    request.getCertificateUrl() != null && !request.getCertificateUrl().isBlank()
                            ? request.getCertificateUrl()
                            : certificateService.buildVerificationUrl(rawId)
            );
        }

        return new CertificateDownload(filename, pdfBytes);
    }

    public record CertificateDownload(String filename, byte[] bytes) {}

    private void safeSendEmail(String to, String subject, String body, String name) {
        try {
            emailService.sendEmail(to, subject, body, name);
        } catch (Exception e) {
            log.error("Failed sending email '{}' to {}", subject, to, e);
        }
    }

    private String toTitleCase(String input) {
        String[] words = input.toLowerCase().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < words.length; i++) {
            if (words[i].isEmpty()) continue;
            if (sb.length() > 0) sb.append(' ');
            sb.append(Character.toUpperCase(words[i].charAt(0)));
            if (words[i].length() > 1) {
                sb.append(words[i].substring(1));
            }
        }
        return sb.toString();
    }

    private boolean isBlank(String val) {
        return val == null || val.isBlank();
    }

    private String nonNull(String val) {
        return val != null && !val.isBlank() ? val : "N/A";
    }
}
