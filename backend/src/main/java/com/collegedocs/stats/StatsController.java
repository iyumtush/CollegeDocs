package com.collegedocs.stats;

import com.collegedocs.auth.UserRepository;
import com.collegedocs.common.Constants;
import com.collegedocs.request.RequestRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
public class StatsController {
    private final UserRepository userRepository;
    private final RequestRepository requestRepository;

    public StatsController(UserRepository userRepository, RequestRepository requestRepository) {
        this.userRepository = userRepository;
        this.requestRepository = requestRepository;
    }

    @GetMapping("/")
    public String health() {
        return "CollegeDocs Java Spring Boot Backend Running";
    }

    @GetMapping("/api/health")
    public ResponseEntity<Map<String, String>> apiHealth() {
        return ResponseEntity.ok(Map.of(
                "status", "ok",
                "service", "collegedocs-backend",
                "timestamp", Instant.now().toString()
        ));
    }

    @GetMapping("/api/stats")
    public ResponseEntity<Map<String, Long>> stats() {
        long students = userRepository.countByRole(Constants.Role.STUDENT);
        long faculty = userRepository.countByRoleIn(List.of(
                Constants.Role.FACULTY,
                Constants.Role.CLASS_INCHARGE,
                Constants.Role.HOD
        ));
        long documents = requestRepository.countByStatus(Constants.Status.HOD_APPROVED);

        return ResponseEntity.ok(Map.of(
                "students", students,
                "faculty", faculty,
                "documents", documents
        ));
    }
}
