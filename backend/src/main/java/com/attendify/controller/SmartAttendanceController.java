package com.attendify.controller;

import com.attendify.dto.SmartAttendanceDto;
import com.attendify.service.SmartAttendanceService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/smart-attendance")
@RequiredArgsConstructor
public class SmartAttendanceController {

    private final SmartAttendanceService smartAttendanceService;

    @GetMapping("/config")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public SmartAttendanceDto.ConfigDto getConfig() {
        return smartAttendanceService.getConfig();
    }

    @PutMapping("/config")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public SmartAttendanceDto.ConfigDto updateConfig(@RequestBody SmartAttendanceDto.ConfigUpdateRequest req) {
        return smartAttendanceService.updateConfig(req);
    }

    @GetMapping("/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public SmartAttendanceDto.StatusDto getStatus(
            @RequestParam(required = false) String classId,
            @RequestParam(required = false) String date) {
        return smartAttendanceService.getStatus(classId, date);
    }

    @GetMapping("/faces")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public List<SmartAttendanceDto.StudentFaceDto> getFaces(@RequestParam(required = false) String classId) {
        return smartAttendanceService.getStudentFaces(classId);
    }

    @PostMapping("/enroll/{studentId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public SmartAttendanceDto.StudentFaceDto enrollFace(
            @PathVariable String studentId,
            @RequestBody SmartAttendanceDto.EnrollFaceRequest req) {
        return smartAttendanceService.enrollFace(studentId, req);
    }

    @PostMapping("/detect")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public List<SmartAttendanceDto.DetectionLogDto> recordDetections(
            @RequestBody SmartAttendanceDto.RecordDetectionRequest req) {
        return smartAttendanceService.recordDetections(req);
    }

    @PostMapping("/evaluate")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public SmartAttendanceDto.EvaluateResponse evaluate(
            @RequestBody(required = false) SmartAttendanceDto.EvaluateRequest req) {
        return smartAttendanceService.evaluateManual(req);
    }

    @GetMapping("/alerts")
    public List<SmartAttendanceDto.ParentAlertDto> getAlerts(
            @RequestParam(required = false) String classId,
            @RequestParam(required = false) String date) {
        return smartAttendanceService.getAlerts(classId, date);
    }
}
