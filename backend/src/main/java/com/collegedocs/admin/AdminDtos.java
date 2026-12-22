package com.collegedocs.admin;

public final class AdminDtos {
    private AdminDtos() {}

    public record VerifyFacultyRequest(
            String status,
            String note
    ) {}

    public record AdminOverviewDto(
            long totalStudents,
            long totalFaculty,
            long pendingFaculty,
            long verifiedFaculty,
            long rejectedFaculty,
            long pendingDomainRequests,
            long totalRequests,
            long approvedDocuments
    ) {}
}
