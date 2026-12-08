package com.attendify.dto;

import com.attendify.enums.AlertChannel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;

public class SmartAttendanceDto {

    @Data
    public static class EnrollFaceRequest {
        private List<Double> descriptor;
    }

    @Data
    public static class DetectionItem {
        private String studentId;
        private double confidence;
    }

    @Data
    public static class RecordDetectionRequest {
        private String classId;
        private String date; // optional yyyy-MM-dd (defaults to today)
        private Integer slotIndex; // optional (defaults to active slot)
        private List<DetectionItem> detections;
    }

    @Data
    public static class EvaluateRequest {
        private String classId;
        private String date; // optional yyyy-MM-dd
        private Integer slotIndex; // optional
        private boolean forceResend;
    }

    @Data
    public static class ConfigUpdateRequest {
        private Boolean enabled;
        private Integer graceMinutesAfterStart;
        private AlertChannel defaultAlertChannel;
        private Boolean autoMarkAbsent;
        private Boolean autoCreateNotice;
        private String timezone;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class StudentFaceDto {
        private String studentId;
        private String enrollmentNo;
        private String name;
        private String parentName;
        private String parentPhone;
        private AlertChannel parentAlertChannel;
        private boolean faceEnrolled;
        private Instant faceRegisteredAt;
        private List<Double> descriptor;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DetectionLogDto {
        private String id;
        private String studentId;
        private String enrollmentNo;
        private String studentName;
        private String classId;
        private String date;
        private int slotIndex;
        private String timeSlot;
        private String subjectCode;
        private double confidence;
        private Instant detectedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ParentAlertDto {
        private String id;
        private String studentId;
        private String enrollmentNo;
        private String studentName;
        private String parentName;
        private String classId;
        private String className;
        private String date;
        private int slotIndex;
        private String timeSlot;
        private String subjectCode;
        private String subjectName;
        private String channel;
        private String recipientPhone;
        private String message;
        private String status;
        private String providerSid;
        private String errorMessage;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ConfigDto {
        private String id;
        private boolean enabled;
        private int graceMinutesAfterStart;
        private AlertChannel defaultAlertChannel;
        private boolean autoMarkAbsent;
        private boolean autoCreateNotice;
        private String timezone;
        private boolean twilioConfigured;
        private Instant updatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SlotSummaryDto {
        private int slotIndex;
        private String timeSlot;
        private String subjectCode;
        private String subjectName;
        private String teacherName;
        private boolean isBreak;
        private boolean activeNow;
        private boolean graceElapsed;
        private int detectedCount;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class StatusDto {
        private String classId;
        private String className;
        private String date;
        private String dayOfWeek;
        private String currentTime;
        private Integer activeSlotIndex;
        private int totalStudents;
        private int enrolledFaces;
        private int detectedInActiveSlot;
        private ConfigDto config;
        private List<SlotSummaryDto> todaySlots;
        private List<DetectionLogDto> recentDetections;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EvaluateResponse {
        private String classId;
        private String date;
        private int slotIndex;
        private String subjectName;
        private int totalStudents;
        private int detectedCount;
        private int absentCount;
        private int noticesCreated;
        private int alertsTriggered;
        private List<ParentAlertDto> alerts;
    }
}
