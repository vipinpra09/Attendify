package com.attendify.repository;

import com.attendify.entity.PrivacyRequest;
import com.attendify.enums.PrivacyRequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PrivacyRequestRepository extends JpaRepository<PrivacyRequest, String> {
    List<PrivacyRequest> findByUserIdOrderByCreatedAtDesc(String userId);
    List<PrivacyRequest> findByInstitutionIdOrderByCreatedAtDesc(String institutionId);
    long countByUserIdAndStatusIn(String userId, List<PrivacyRequestStatus> statuses);
}
