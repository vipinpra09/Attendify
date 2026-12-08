package com.attendify.repository;

import com.attendify.entity.CameraDetectionLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface CameraDetectionLogRepository extends JpaRepository<CameraDetectionLog, String> {

    List<CameraDetectionLog> findByCollegeClass_IdAndDateAndSlotIndex(String classId, LocalDate date, int slotIndex);

    List<CameraDetectionLog> findByCollegeClass_IdAndDateOrderByDetectedAtDesc(String classId, LocalDate date);

    Optional<CameraDetectionLog> findByStudent_IdAndDateAndSlotIndex(String studentId, LocalDate date, int slotIndex);
}
