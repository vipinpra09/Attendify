package com.attendify.repository;

import com.attendify.entity.SecurityIncident;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SecurityIncidentRepository extends JpaRepository<SecurityIncident, String> {
    List<SecurityIncident> findByInstitutionIdOrderByDetectedAtDesc(String institutionId);
}
