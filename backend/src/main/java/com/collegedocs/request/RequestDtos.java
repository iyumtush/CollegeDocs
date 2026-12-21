package com.collegedocs.request;

import com.collegedocs.auth.AuthDtos;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

public final class RequestDtos {
    private static final DateTimeFormatter INDIA_DATE_FORMAT =
            DateTimeFormatter.ofPattern("d MMM yyyy, h:mm a", Locale.of("en", "IN"))
                    .withZone(ZoneId.of("Asia/Kolkata"));

    private RequestDtos() {}

    public record CreateRequestDto(
            String documentType,
            String purpose,
            String course,
            String yearOfStudy,
            String academicSession,
            String semester
    ) {}

    public record UpdateRequestDto(
            String status,
            Double attendancePercentage,
            String classInchargeComment,
            String hodComment
    ) {}

    public record RequestResponseDto(
            String id,
            String documentType,
            String customDocumentName,
            String purpose,
            String additionalDetails,
            String status,
            String createdAt,
            String certificateId,
            String certificateUrl,
            String classInchargeComments,
            String hodComments,
            String rejectionReason,
            String course,
            String yearOfStudy,
            String academicSession,
            String semester,
            Double attendancePercentage,
            String section,
            AuthDtos.UserDto student
    ) {
        public static RequestResponseDto fromEntity(RequestEntity r) {
            return new RequestResponseDto(
                    r.getId(),
                    r.getType(),
                    null,
                    r.getReason(),
                    null,
                    r.getStatus(),
                    r.getCreatedAt() != null ? INDIA_DATE_FORMAT.format(r.getCreatedAt()) : "",
                    r.getCertificateId(),
                    r.getCertificateUrl(),
                    r.getClassInchargeComment(),
                    r.getHodComment(),
                    null,
                    r.getCourse(),
                    r.getYearOfStudy(),
                    r.getAcademicSession(),
                    r.getSemester(),
                    r.getAttendancePercentage(),
                    r.getSection(),
                    r.getStudent() != null ? AuthDtos.UserDto.fromEntity(r.getStudent()) : null
            );
        }
    }
}
