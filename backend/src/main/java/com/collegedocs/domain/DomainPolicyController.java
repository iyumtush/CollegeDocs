package com.collegedocs.domain;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/domain-policy")
public class DomainPolicyController {
    private final EmailDomainPolicyService policyService;

    public DomainPolicyController(EmailDomainPolicyService policyService) {
        this.policyService = policyService;
    }

    @GetMapping
    public ResponseEntity<EmailDomainPolicyService.PolicyDto> getPublicPolicy() {
        return ResponseEntity.ok(policyService.getPolicy());
    }
}
