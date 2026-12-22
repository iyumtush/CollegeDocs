package com.collegedocs.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.Optional;

public interface PendingRegistrationRepository extends JpaRepository<PendingRegistrationEntity, String> {
    Optional<PendingRegistrationEntity> findByToken(String token);
    void deleteByExpiresAtBefore(Instant now);
}
