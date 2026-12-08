package com.attendify.dto;

import com.attendify.enums.ConsentStatus;
import com.attendify.enums.PrivacyRequestStatus;
import com.attendify.enums.PrivacyRequestType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public class PrivacyDto {

    @Data
    public static class ConsentActionRequest {
        private String purposeCode;
        private String noticeVersion;
    }

    @Data
    public static class CreatePrivacyRequest {
        private PrivacyRequestType requestType;
        private Map<String, Object> details;
    }

    @Data
    public static class ReviewPrivacyRequest {
        private PrivacyRequestStatus status;
        private String resolutionNote;
    }

    @Data
    public static class CreateComplaintRequest {
        private String category;
        private String subject;
        private String description;
        private String attachmentRef;
    }

    @Data
    public static class RespondComplaintRequest {
        private String status;
        private String responseText;
    }

    @Data
    public static class RetentionUpdateRequest {
        private String dataCategory;
        private int retentionDays;
        private String legalBasis;
        private boolean autoDeleteEnabled;
        private boolean anonymizeOnExpiry;
    }

    @Data
    public static class CreateIncidentRequest {
        private String title;
        private String severity;
        private String affectedCategories;
        private int affectedUserCount;
        private String containmentActions;
    }

    @Data
    public static class UpdateIncidentRequest {
        private String status;
        private String containmentActions;
        private String remediationDetails;
        private Boolean dpbNotified;
        private Boolean individualsNotified;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PurposeInfo {
        private String purposeCode;
        private String title;
        private String description;
        private String lawfulBasis;
        private boolean optional;
        private String noticeVersion;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PolicyMetadataDto {
        private String dataFiduciaryName;
        private String dataFiduciaryAddress;
        private String grievanceOfficerName;
        private String grievanceOfficerEmail;
        private String noticeVersion;
        private String legalFrameworkNote;
        private List<PurposeInfo> purposes;
        private List<Map<String, String>> processors;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ConsentRecordDto {
        private String id;
        private String purposeCode;
        private String purposeTitle;
        private String noticeVersion;
        private String lawfulBasis;
        private ConsentStatus status;
        private Instant grantedAt;
        private Instant withdrawnAt;
        private Instant updatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PrivacyRequestDto {
        private String id;
        private String userId;
        private String institutionId;
        private PrivacyRequestType requestType;
        private PrivacyRequestStatus status;
        private String detailsJson;
        private String retentionCheckNote;
        private String resolutionNote;
        private String reviewedBy;
        private Instant createdAt;
        private Instant updatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ComplaintDto {
        private String id;
        private String userId;
        private String institutionId;
        private String category;
        private String subject;
        private String description;
        private String attachmentRef;
        private String status;
        private String responseText;
        private String respondedBy;
        private Instant createdAt;
        private Instant updatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RetentionPolicyDto {
        private String id;
        private String institutionId;
        private String dataCategory;
        private int retentionDays;
        private String legalBasis;
        private boolean autoDeleteEnabled;
        private boolean anonymizeOnExpiry;
        private Instant updatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class IncidentDto {
        private String id;
        private String institutionId;
        private String title;
        private String severity;
        private String affectedCategories;
        private int affectedUserCount;
        private String status;
        private String containmentActions;
        private String remediationDetails;
        private boolean dpbNotified;
        private Instant dpbNotifiedAt;
        private boolean individualsNotified;
        private Instant individualsNotifiedAt;
        private String reportedBy;
        private Instant detectedAt;
        private Instant updatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AuditLogDto {
        private String id;
        private String actorUserId;
        private String actorRole;
        private String action;
        private String targetType;
        private String targetId;
        private String details;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MyDataDto {
        private String userId;
        private String name;
        private String email;
        private String role;
        private String institutionId;
        private String personId;
        private Map<String, Object> profile;
        private Map<String, Object> attendanceSummary;
        private long cameraDetectionCount;
        private List<ConsentRecordDto> consents;
        private List<PrivacyRequestDto> requests;
        private List<ComplaintDto> complaints;
    }
}
