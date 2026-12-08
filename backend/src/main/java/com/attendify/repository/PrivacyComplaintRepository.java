package com.attendify.repository;

import com.attendify.entity.PrivacyComplaint;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PrivacyComplaintRepository extends JpaRepository<PrivacyComplaint, String> {
    List<PrivacyComplaint> findByUserIdOrderByCreatedAtDesc(String userId);
    List<PrivacyComplaint> findByInstitutionIdOrderByCreatedAtDesc(String institutionId);
}
