package com.collegedocs.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "EmailDomainPolicy")
public class EmailDomainPolicyEntity {

    @Id
    @Column(name = "id", nullable = false)
    private Integer id = 1;

    @Column(name = "allowAll", nullable = false)
    private boolean allowAll = true;

    @Column(name = "allowedDomains", nullable = false)
    private String allowedDomains = "";

    @Column(name = "updatedAt", nullable = false)
    private Instant updatedAt = Instant.now();

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public boolean isAllowAll() { return allowAll; }
    public void setAllowAll(boolean allowAll) { this.allowAll = allowAll; }

    public String getAllowedDomains() { return allowedDomains; }
    public void setAllowedDomains(String allowedDomains) { this.allowedDomains = allowedDomains; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
