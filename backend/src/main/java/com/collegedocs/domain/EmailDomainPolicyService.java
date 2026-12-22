package com.collegedocs.domain;

import com.collegedocs.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class EmailDomainPolicyService {
    private static final int POLICY_ID = 1;
    private static final Pattern DOMAIN_PATTERN = Pattern.compile(
            "^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$"
    );

    private final EmailDomainPolicyRepository repository;

    public EmailDomainPolicyService(EmailDomainPolicyRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public PolicyDto getPolicy() {
        EmailDomainPolicyEntity entity = repository.findById(POLICY_ID).orElseGet(() -> {
            EmailDomainPolicyEntity def = new EmailDomainPolicyEntity();
            def.setId(POLICY_ID);
            def.setAllowAll(true);
            def.setAllowedDomains("");
            def.setUpdatedAt(Instant.now());
            return def;
        });
        return toDto(entity);
    }

    @Transactional
    public PolicyDto updatePolicy(boolean allowAll, List<String> rawDomains) {
        List<String> normalized = normalizeAndValidateDomains(rawDomains);
        if (!allowAll && normalized.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Add at least one valid email domain (e.g., kdkce.edu.in), or switch to Allow All Domains.");
        }

        EmailDomainPolicyEntity entity = repository.findById(POLICY_ID).orElseGet(() -> {
            EmailDomainPolicyEntity created = new EmailDomainPolicyEntity();
            created.setId(POLICY_ID);
            return created;
        });

        entity.setAllowAll(allowAll);
        entity.setAllowedDomains(String.join(",", normalized));
        entity.setUpdatedAt(Instant.now());

        return toDto(repository.save(entity));
    }

    @Transactional(readOnly = true)
    public boolean isEmailAllowed(String email) {
        PolicyDto policy = getPolicy();
        if (policy.allowAll()) {
            return true;
        }
        String domain = extractDomain(email);
        if (domain == null || domain.isBlank()) {
            return false;
        }
        return policy.allowedDomains().contains(domain);
    }

    public String extractDomain(String email) {
        if (email == null) return null;
        String trimmed = email.trim().toLowerCase(Locale.ROOT);
        int at = trimmed.lastIndexOf('@');
        if (at < 0 || at == trimmed.length() - 1) return null;
        return trimmed.substring(at + 1).trim();
    }

    private List<String> normalizeAndValidateDomains(List<String> rawDomains) {
        if (rawDomains == null || rawDomains.isEmpty()) {
            return List.of();
        }
        Set<String> result = new LinkedHashSet<>();
        for (String entry : rawDomains) {
            if (entry == null) continue;
            // Support comma- or whitespace-separated pasted lists
            for (String token : entry.split("[,;\\s]+")) {
                String cleaned = token.trim().toLowerCase(Locale.ROOT);
                while (cleaned.startsWith("@")) {
                    cleaned = cleaned.substring(1).trim();
                }
                if (cleaned.isEmpty()) continue;
                if (!DOMAIN_PATTERN.matcher(cleaned).matches()) {
                    throw new ApiException(HttpStatus.BAD_REQUEST,
                            "Invalid email domain format: @" + cleaned + ". Example: kdkce.edu.in or gmail.com");
                }
                result.add(cleaned);
            }
        }
        return List.copyOf(result);
    }

    private PolicyDto toDto(EmailDomainPolicyEntity entity) {
        List<String> list = entity.getAllowedDomains() == null || entity.getAllowedDomains().isBlank()
                ? List.of()
                : Arrays.stream(entity.getAllowedDomains().split(","))
                        .map(String::trim)
                        .filter(s -> !s.isEmpty())
                        .toList();
        return new PolicyDto(
                entity.isAllowAll(),
                list,
                entity.getUpdatedAt() != null ? entity.getUpdatedAt().toString() : null
        );
    }

    public record PolicyDto(
            boolean allowAll,
            List<String> allowedDomains,
            String updatedAt
    ) {}

    public record UpdatePolicyRequest(
            boolean allowAll,
            List<String> allowedDomains
    ) {}
}
