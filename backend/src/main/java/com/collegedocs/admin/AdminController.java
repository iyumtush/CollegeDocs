package com.collegedocs.admin;

import com.collegedocs.auth.AuthDtos;
import com.collegedocs.common.ApiException;
import com.collegedocs.domain.EmailDomainPolicyService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final AdminService adminService;
    private final AdminReportService adminReportService;
    private final EmailDomainPolicyService domainPolicyService;

    public AdminController(
            AdminService adminService,
            AdminReportService adminReportService,
            EmailDomainPolicyService domainPolicyService
    ) {
        this.adminService = adminService;
        this.adminReportService = adminReportService;
        this.domainPolicyService = domainPolicyService;
    }

    @GetMapping("/overview")
    public ResponseEntity<AdminDtos.AdminOverviewDto> overview() {
        return ResponseEntity.ok(adminService.getOverview());
    }

    @GetMapping("/faculty")
    public ResponseEntity<Map<String, Object>> listFaculty() {
        List<AuthDtos.UserDto> faculty = adminService.listFaculty();
        return ResponseEntity.ok(Map.of("faculty", faculty));
    }

    @GetMapping("/students")
    public ResponseEntity<Map<String, Object>> listStudents() {
        List<AuthDtos.UserDto> students = adminService.listStudents();
        return ResponseEntity.ok(Map.of("students", students));
    }

    @PatchMapping("/faculty/{id}/verify")
    public ResponseEntity<Map<String, Object>> verifyFaculty(
            @PathVariable String id,
            @RequestBody AdminDtos.VerifyFacultyRequest body
    ) {
        AuthDtos.UserDto updated = adminService.verifyFaculty(id, body);
        String msg = switch (updated.verificationStatus()) {
            case "APPROVED" -> "Faculty account verified and approved";
            case "REJECTED" -> "Faculty verification rejected";
            default -> "Faculty verification status updated";
        };
        return ResponseEntity.ok(Map.of(
                "message", msg,
                "faculty", updated
        ));
    }

    @GetMapping("/domain-policy")
    public ResponseEntity<EmailDomainPolicyService.PolicyDto> getDomainPolicy() {
        return ResponseEntity.ok(domainPolicyService.getPolicy());
    }

    @PutMapping("/domain-policy")
    public ResponseEntity<Map<String, Object>> updateDomainPolicy(
            @RequestBody EmailDomainPolicyService.UpdatePolicyRequest body
    ) {
        EmailDomainPolicyService.PolicyDto updated = domainPolicyService.updatePolicy(
                body.allowAll(),
                body.allowedDomains()
        );
        String msg = updated.allowAll()
                ? "Email domain restriction disabled — all domains can register"
                : "Allowed email domains updated (" + updated.allowedDomains().size() + ")";
        return ResponseEntity.ok(Map.of(
                "message", msg,
                "policy", updated
        ));
    }

    @GetMapping("/domain-requests")
    public ResponseEntity<Map<String, Object>> listDomainRequests() {
        return ResponseEntity.ok(Map.of("requests", adminService.listDomainRequests()));
    }

    @PatchMapping("/users/{id}/verify")
    public ResponseEntity<Map<String, Object>> verifyUser(
            @PathVariable String id,
            @RequestBody AdminDtos.VerifyFacultyRequest body
    ) {
        AuthDtos.UserDto updated = adminService.verifyUser(id, body);
        String msg = switch (updated.verificationStatus()) {
            case "APPROVED" -> "User account & email domain verified";
            case "REJECTED" -> "User verification declined";
            default -> "User verification status updated";
        };
        return ResponseEntity.ok(Map.of(
                "message", msg,
                "user", updated
        ));
    }

    @GetMapping("/records")
    public ResponseEntity<AdminReportService.RecordsReportDto> getRecords(
            @RequestParam(required = false) String branch,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String type
    ) {
        return ResponseEntity.ok(adminReportService.buildReport(branch, status, type));
    }

    @GetMapping("/records/export")
    public ResponseEntity<byte[]> exportRecords(
            @RequestParam(defaultValue = "pdf") String format,
            @RequestParam(required = false) String branch,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String type
    ) {
        AdminReportService.ExportedFile file = switch (format.trim().toLowerCase()) {
            case "pdf" -> adminReportService.exportPdf(branch, status, type);
            case "xlsx", "excel" -> adminReportService.exportXlsx(branch, status, type);
            case "csv" -> adminReportService.exportCsv(branch, status, type);
            default -> throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Unsupported export format. Use pdf, xlsx, or csv.");
        };

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(file.contentType()));
        headers.setContentDisposition(
                ContentDisposition.attachment()
                        .filename(file.filename(), StandardCharsets.UTF_8)
                        .build()
        );
        return ResponseEntity.ok().headers(headers).body(file.bytes());
    }
}
