package com.collegedocs.request;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RequestRepository extends JpaRepository<RequestEntity, String> {
    List<RequestEntity> findByStudentIdOrderByCreatedAtDesc(String studentId);
    List<RequestEntity> findByBranchAndSectionOrderByCreatedAtDesc(String branch, String section);
    List<RequestEntity> findByBranchOrderByCreatedAtDesc(String branch);
    List<RequestEntity> findAllByOrderByCreatedAtDesc();
    long countByStatus(String status);
}
