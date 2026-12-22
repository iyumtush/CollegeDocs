package com.collegedocs.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;

public interface PendingRegistrationRepository extends JpaRepository<PendingRegistrationEntity, String> {
    void deleteByExpiresAtBefore(Instant now);
}
