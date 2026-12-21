package com.collegedocs.admin;

import com.collegedocs.auth.AuthDtos;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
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
}
