package com.attendify.repository;

import com.attendify.entity.PrivacyAuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PrivacyAuditLogRepository extends JpaRepository<PrivacyAuditLog, String> {
    List<PrivacyAuditLog> findTop100ByInstitutionIdOrderByCreatedAtDesc(String institutionId);
}
