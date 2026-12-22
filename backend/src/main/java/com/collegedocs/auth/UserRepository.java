package com.collegedocs.auth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<UserEntity, String> {
    Optional<UserEntity> findByEmail(String email);
    List<UserEntity> findByRoleAndBranchAndSection(String role, String branch, String section);
    List<UserEntity> findByRoleAndBranch(String role, String branch);
    List<UserEntity> findByRole(String role);
    List<UserEntity> findByRoleInOrderByCreatedAtDesc(Collection<String> roles);
    List<UserEntity> findByRoleOrderByCreatedAtDesc(String role);
    List<UserEntity> findByDomainUnverifiedTrueOrderByCreatedAtDesc();
    long countByRole(String role);
    long countByRoleIn(Collection<String> roles);
    long countByRoleInAndVerificationStatus(Collection<String> roles, String verificationStatus);
    long countByDomainUnverifiedTrueAndVerificationStatus(String verificationStatus);
}
