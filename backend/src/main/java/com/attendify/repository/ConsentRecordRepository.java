package com.attendify.repository;

import com.attendify.entity.ConsentRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ConsentRecordRepository extends JpaRepository<ConsentRecord, String> {
    List<ConsentRecord> findByUserIdOrderByUpdatedAtDesc(String userId);
    Optional<ConsentRecord> findByUserIdAndPurposeCode(String userId, String purposeCode);
    List<ConsentRecord> findByInstitutionIdOrderByUpdatedAtDesc(String institutionId);
}
