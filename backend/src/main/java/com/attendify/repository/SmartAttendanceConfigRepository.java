package com.attendify.repository;

import com.attendify.entity.SmartAttendanceConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SmartAttendanceConfigRepository extends JpaRepository<SmartAttendanceConfig, String> {
}
