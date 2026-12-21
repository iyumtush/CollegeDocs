package com.collegedocs.request;

import com.collegedocs.security.AuthenticatedUser;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/requests")
public class RequestController {
    private final RequestService requestService;

    public RequestController(RequestService requestService) {
        this.requestService = requestService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> listRequests(@AuthenticationPrincipal AuthenticatedUser principal) {
        List<RequestDtos.RequestResponseDto> requests = requestService.getRequestsForUser(principal.userId());
        return ResponseEntity.ok(Map.of("requests", requests));
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> createRequest(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody RequestDtos.CreateRequestDto body
    ) {
        RequestDtos.RequestResponseDto created = requestService.createRequest(principal.userId(), body);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("request", created));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<Map<String, Object>> updateRequest(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable String id,
            @RequestBody RequestDtos.UpdateRequestDto body
    ) {
        RequestDtos.RequestResponseDto updated = requestService.updateRequest(principal.userId(), id, body);
        return ResponseEntity.ok(Map.of("request", updated));
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<byte[]> downloadCertificate(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable String id
    ) {
        RequestService.CertificateDownload download = requestService.downloadCertificate(principal.userId(), id);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(
                ContentDisposition.attachment()
                        .filename(download.filename(), StandardCharsets.UTF_8)
                        .build()
        );
        return ResponseEntity.ok().headers(headers).body(download.bytes());
    }
}
