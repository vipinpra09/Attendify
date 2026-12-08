package com.attendify.repository;

import com.attendify.entity.ParentAlertLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface ParentAlertLogRepository extends JpaRepository<ParentAlertLog, String> {

    boolean existsByStudent_IdAndDateAndSlotIndexAndChannel(String studentId, LocalDate date, int slotIndex, String channel);

    List<ParentAlertLog> findTop100ByOrderByCreatedAtDesc();

    List<ParentAlertLog> findByCollegeClass_IdOrderByCreatedAtDesc(String classId);

    List<ParentAlertLog> findByCollegeClass_IdAndDateOrderByCreatedAtDesc(String classId, LocalDate date);

    List<ParentAlertLog> findByStudent_IdOrderByCreatedAtDesc(String studentId);
}
