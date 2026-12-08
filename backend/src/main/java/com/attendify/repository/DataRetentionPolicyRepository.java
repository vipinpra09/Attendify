package com.attendify.repository;

import com.attendify.entity.DataRetentionPolicy;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DataRetentionPolicyRepository extends JpaRepository<DataRetentionPolicy, String> {
    List<DataRetentionPolicy> findByInstitutionIdOrderByDataCategoryAsc(String institutionId);
    Optional<DataRetentionPolicy> findByInstitutionIdAndDataCategory(String institutionId, String dataCategory);
}
