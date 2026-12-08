package com.attendify.service;

import com.attendify.dto.PrivacyDto;
import com.attendify.entity.*;
import com.attendify.enums.*;
import com.attendify.exception.ApiException;
import com.attendify.repository.*;
import com.attendify.security.UserPrincipal;
import com.attendify.util.IdUtil;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class PrivacyService {

    public static final String DEFAULT_INSTITUTION = "default_inst";
    public static final String CURRENT_NOTICE_VERSION = "2025.1";

    private static final List<PrivacyDto.PurposeInfo> PURPOSES = List.of(
            PrivacyDto.PurposeInfo.builder()
                    .purposeCode("CORE_ACADEMIC_ATTENDANCE")
                    .title("Core Academic Attendance & Timetable")
                    .description("Recording class attendance, computing 75% eligibility, and maintaining institutional academic registers.")
                    .lawfulBasis("INSTITUTIONAL_OBLIGATION")
                    .optional(false)
                    .noticeVersion(CURRENT_NOTICE_VERSION)
                    .build(),
            PrivacyDto.PurposeInfo.builder()
                    .purposeCode("AI_CAMERA_ATTENDANCE")
                    .title("AI Camera Facial Recognition Attendance")
                    .description("Optional client-side facial descriptor matching during scheduled lecture slots to mark attendance.")
                    .lawfulBasis("CONSENT")
                    .optional(true)
                    .noticeVersion(CURRENT_NOTICE_VERSION)
                    .build(),
            PrivacyDto.PurposeInfo.builder()
                    .purposeCode("PARENT_SMS_CALL_ALERTS")
                    .title("Automated Parent SMS & Voice Call Alerts")
                    .description("Dispatching absence notifications to registered parent/guardian phone numbers when undetected.")
                    .lawfulBasis("CONSENT")
                    .optional(true)
                    .noticeVersion(CURRENT_NOTICE_VERSION)
                    .build(),
            PrivacyDto.PurposeInfo.builder()
                    .purposeCode("ANALYTICS_IMPROVEMENT")
                    .title("Attendance Analytics & Risk Insights")
                    .description("Aggregated trend reporting to identify low-attendance risk early.")
                    .lawfulBasis("CONSENT")
                    .optional(true)
                    .noticeVersion(CURRENT_NOTICE_VERSION)
                    .build(),
            PrivacyDto.PurposeInfo.builder()
                    .purposeCode("GUARDIAN_VERIFIED_CONSENT")
                    .title("Verifiable Parent/Guardian Consent (Under 18)")
                    .description("Required for students under 18 years before optional biometric or parent-alert processing.")
                    .lawfulBasis("CONSENT")
                    .optional(true)
                    .noticeVersion(CURRENT_NOTICE_VERSION)
                    .build()
    );

    private final AuthService authService;
    private final UserRepository userRepository;
    private final StudentRepository studentRepository;
    private final TeacherRepository teacherRepository;
    private final AttendanceRecordRepository attendanceRepository;
    private final CameraDetectionLogRepository detectionRepository;
    private final ConsentRecordRepository consentRepository;
    private final PrivacyRequestRepository requestRepository;
    private final PrivacyComplaintRepository complaintRepository;
    private final DataRetentionPolicyRepository retentionRepository;
    private final SecurityIncidentRepository incidentRepository;
    private final PrivacyAuditLogRepository auditRepository;
    private final ObjectMapper objectMapper;

    @Value("${attendify.privacy.fiduciary-name:[Institution / Data Fiduciary Name]}")
    private String fiduciaryName;

    @Value("${attendify.privacy.fiduciary-address:[Institution Registered Address]}")
    private String fiduciaryAddress;

    @Value("${attendify.privacy.grievance-officer-name:[Grievance Officer Name]}")
    private String grievanceOfficerName;

    @Value("${attendify.privacy.grievance-officer-email:[grievance@institution.edu]}")
    private String grievanceOfficerEmail;

    public PrivacyDto.PolicyMetadataDto getPolicyMetadata() {
        return PrivacyDto.PolicyMetadataDto.builder()
                .dataFiduciaryName(fiduciaryName)
                .dataFiduciaryAddress(fiduciaryAddress)
                .grievanceOfficerName(grievanceOfficerName)
                .grievanceOfficerEmail(grievanceOfficerEmail)
                .noticeVersion(CURRENT_NOTICE_VERSION)
                .legalFrameworkNote(
                        "Aligned with India's Digital Personal Data Protection Act, 2023 (Act No. 22 of 2023) and the Digital Personal Data Protection Rules, 2025 (notified 14 Nov 2025, phased commencement). Institution-specific fields must be configured before production sign-off."
                )
                .purposes(PURPOSES)
                .processors(List.of(
                        Map.of("name", "Vercel", "role", "Frontend Hosting & CDN", "data", "Web assets, request metadata"),
                        Map.of("name", "Neon / Render PostgreSQL", "role", "Database & Serverless Hosting", "data", "Encrypted/stored academic & privacy records"),
                        Map.of("name", "Twilio (Optional)", "role", "SMS & Voice Call Gateway", "data", "Parent phone number and absence alert text when enabled"),
                        Map.of("name", "Client-Side Face-API", "role", "On-Device Facial Descriptor Extraction", "data", "Runs in browser; raw video frames are not uploaded to external AI APIs")
                ))
                .build();
    }

    @Transactional(readOnly = true)
    public PrivacyDto.MyDataDto getMyData() {
        UserPrincipal principal = authService.currentPrincipal();
        AppUser user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found."));
        String instId = resolveInstitution(user.getInstitutionId());

        Map<String, Object> profile = new LinkedHashMap<>();
        Map<String, Object> attendanceSummary = new LinkedHashMap<>();
        long cameraCount = 0;

        if (user.getRole() == Role.STUDENT && user.getPersonId() != null) {
            studentRepository.findById(user.getPersonId()).ifPresent(s -> {
                profile.put("enrollmentNo", s.getEnrollmentNo());
                profile.put("phone", s.getPhone());
                profile.put("branch", s.getBranch());
                profile.put("semester", s.getSemester());
                profile.put("section", s.getSection());
                profile.put("parentName", s.getParentName());
                profile.put("parentPhone", s.getParentPhone());
                profile.put("parentAlertChannel", s.getParentAlertChannel());
                profile.put("faceEnrolled", s.getFaceDescriptorJson() != null && !s.getFaceDescriptorJson().isBlank());
                profile.put("isMinor", Boolean.TRUE.equals(s.getIsMinor()));
                profile.put("guardianName", s.getGuardianName());
            });
            long total = attendanceRepository.countByStudent_Id(user.getPersonId());
            long present = attendanceRepository.countByStudent_IdAndStatus(user.getPersonId(), AttendanceStatus.PRESENT);
            attendanceSummary.put("totalClasses", total);
            attendanceSummary.put("present", present);
            attendanceSummary.put("absent", Math.max(0, total - present));
            attendanceSummary.put("percent", total == 0 ? null : Math.round((present * 1000.0) / total) / 10.0);
            cameraCount = detectionRepository.findAll().stream()
                    .filter(d -> d.getStudent().getId().equals(user.getPersonId()))
                    .count();
        } else if (user.getRole() == Role.TEACHER && user.getPersonId() != null) {
            teacherRepository.findById(user.getPersonId()).ifPresent(t -> {
                profile.put("department", t.getDepartment());
                profile.put("phone", t.getPhone());
                profile.put("employeeCode", t.getEmployeeCode());
            });
        }

        return PrivacyDto.MyDataDto.builder()
                .userId(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .role(user.getRole().name())
                .institutionId(instId)
                .personId(user.getPersonId())
                .profile(profile)
                .attendanceSummary(attendanceSummary)
                .cameraDetectionCount(cameraCount)
                .consents(getMyConsents())
                .requests(getMyRequests())
                .complaints(getMyComplaints())
                .build();
    }

    @Transactional
    public Map<String, Object> exportMyData(String format) {
        UserPrincipal principal = authService.currentPrincipal();
        PrivacyDto.MyDataDto data = getMyData();
        logAudit(resolveInstitution(principal.getRole().name()), principal, "DATA_EXPORT", "USER", principal.getId(),
                "Exported personal data in " + (format == null ? "JSON" : format.toUpperCase()));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("exportedAt", Instant.now().toString());
        out.put("format", format == null ? "JSON" : format.toUpperCase());
        out.put("data", data);
        return out;
    }

    @Transactional(readOnly = true)
    public List<PrivacyDto.ConsentRecordDto> getMyConsents() {
        UserPrincipal principal = authService.currentPrincipal();
        return consentRepository.findByUserIdOrderByUpdatedAtDesc(principal.getId()).stream()
                .map(this::toConsentDto)
                .toList();
    }

    @Transactional
    public PrivacyDto.ConsentRecordDto grantConsent(PrivacyDto.ConsentActionRequest req) {
        UserPrincipal principal = authService.currentPrincipal();
        PrivacyDto.PurposeInfo purpose = findPurpose(req.getPurposeCode());
        if (!purpose.isOptional()) {
            throw ApiException.badRequest("Core academic attendance operates under institutional obligation, not optional consent.");
        }

        AppUser user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found."));
        String instId = resolveInstitution(user.getInstitutionId());
        Instant now = Instant.now();

        ConsentRecord record = consentRepository.findByUserIdAndPurposeCode(user.getId(), purpose.getPurposeCode())
                .orElseGet(() -> ConsentRecord.builder()
                        .id(IdUtil.uid("con"))
                        .userId(user.getId())
                        .institutionId(instId)
                        .purposeCode(purpose.getPurposeCode())
                        .build());

        record.setPurposeTitle(purpose.getTitle());
        record.setNoticeVersion(req.getNoticeVersion() != null ? req.getNoticeVersion() : CURRENT_NOTICE_VERSION);
        record.setLawfulBasis(purpose.getLawfulBasis());
        record.setStatus(ConsentStatus.GRANTED);
        record.setGrantedAt(now);
        record.setWithdrawnAt(null);
        record.setUpdatedAt(now);
        record = consentRepository.save(record);

        logAudit(instId, principal, "CONSENT_GRANTED", "CONSENT", record.getId(), purpose.getPurposeCode());
        return toConsentDto(record);
    }

    @Transactional
    public PrivacyDto.ConsentRecordDto withdrawConsent(PrivacyDto.ConsentActionRequest req) {
        UserPrincipal principal = authService.currentPrincipal();
        PrivacyDto.PurposeInfo purpose = findPurpose(req.getPurposeCode());
        AppUser user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found."));
        String instId = resolveInstitution(user.getInstitutionId());
        Instant now = Instant.now();

        ConsentRecord record = consentRepository.findByUserIdAndPurposeCode(user.getId(), purpose.getPurposeCode())
                .orElseGet(() -> ConsentRecord.builder()
                        .id(IdUtil.uid("con"))
                        .userId(user.getId())
                        .institutionId(instId)
                        .purposeCode(purpose.getPurposeCode())
                        .purposeTitle(purpose.getTitle())
                        .noticeVersion(CURRENT_NOTICE_VERSION)
                        .lawfulBasis(purpose.getLawfulBasis())
                        .build());

        record.setStatus(ConsentStatus.WITHDRAWN);
        record.setWithdrawnAt(now);
        record.setUpdatedAt(now);
        record = consentRepository.save(record);

        // If withdrawing AI camera consent, clear optional biometric descriptor immediately
        if ("AI_CAMERA_ATTENDANCE".equals(purpose.getPurposeCode()) && user.getPersonId() != null) {
            studentRepository.findById(user.getPersonId()).ifPresent(s -> {
                s.setFaceDescriptorJson(null);
                s.setFaceRegisteredAt(null);
                studentRepository.save(s);
            });
        }

        logAudit(instId, principal, "CONSENT_WITHDRAWN", "CONSENT", record.getId(), purpose.getPurposeCode());
        return toConsentDto(record);
    }

    @Transactional
    public PrivacyDto.PrivacyRequestDto createRequest(PrivacyDto.CreatePrivacyRequest req) {
        UserPrincipal principal = authService.currentPrincipal();
        if (req == null || req.getRequestType() == null) {
            throw ApiException.badRequest("Request type is required.");
        }
        AppUser user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found."));
        String instId = resolveInstitution(user.getInstitutionId());
        Instant now = Instant.now();

        String detailsJson = "{}";
        try {
            if (req.getDetails() != null) {
                detailsJson = objectMapper.writeValueAsString(req.getDetails());
            }
        } catch (Exception e) {
            throw ApiException.badRequest("Invalid details payload.");
        }

        String retentionNote = null;
        if (req.getRequestType() == PrivacyRequestType.ERASURE && user.getPersonId() != null) {
            long attCount = attendanceRepository.countByStudent_Id(user.getPersonId());
            retentionNote = attCount > 0
                    ? "Institutional retention check: " + attCount + " attendance record(s) exist. Mandatory academic registers cannot be auto-deleted; optional biometric descriptors and alert logs can be erased/anonymized upon approval."
                    : "No mandatory attendance records blocking erasure.";
        }

        PrivacyRequest entity = PrivacyRequest.builder()
                .id(IdUtil.uid("prq"))
                .userId(user.getId())
                .institutionId(instId)
                .requestType(req.getRequestType())
                .status(PrivacyRequestStatus.SUBMITTED)
                .detailsJson(detailsJson)
                .retentionCheckNote(retentionNote)
                .createdAt(now)
                .updatedAt(now)
                .build();
        entity = requestRepository.save(entity);
        logAudit(instId, principal, "PRIVACY_REQUEST_CREATED", "PRIVACY_REQUEST", entity.getId(), req.getRequestType().name());
        return toRequestDto(entity);
    }

    @Transactional(readOnly = true)
    public List<PrivacyDto.PrivacyRequestDto> getMyRequests() {
        UserPrincipal principal = authService.currentPrincipal();
        if (isAdmin(principal)) {
            AppUser admin = userRepository.findById(principal.getId()).orElse(null);
            String instId = resolveInstitution(admin != null ? admin.getInstitutionId() : null);
            return requestRepository.findByInstitutionIdOrderByCreatedAtDesc(instId).stream()
                    .map(this::toRequestDto)
                    .toList();
        }
        return requestRepository.findByUserIdOrderByCreatedAtDesc(principal.getId()).stream()
                .map(this::toRequestDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public PrivacyDto.PrivacyRequestDto getRequestById(String id) {
        UserPrincipal principal = authService.currentPrincipal();
        PrivacyRequest req = requestRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Privacy request not found."));
        if (!req.getUserId().equals(principal.getId()) && !isAdmin(principal)) {
            throw ApiException.forbidden("You cannot access another user's privacy request.");
        }
        if (isAdmin(principal)) {
            AppUser admin = userRepository.findById(principal.getId()).orElse(null);
            String instId = resolveInstitution(admin != null ? admin.getInstitutionId() : null);
            if (!req.getInstitutionId().equals(instId) && principal.getRole() != Role.SUPER_ADMIN) {
                throw ApiException.forbidden("Cross-institution access is denied.");
            }
        }
        return toRequestDto(req);
    }

    @Transactional
    public PrivacyDto.PrivacyRequestDto reviewRequest(String id, PrivacyDto.ReviewPrivacyRequest body) {
        UserPrincipal principal = requireAdmin();
        PrivacyRequest req = requestRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Privacy request not found."));

        AppUser admin = userRepository.findById(principal.getId()).orElse(null);
        String instId = resolveInstitution(admin != null ? admin.getInstitutionId() : null);
        if (!req.getInstitutionId().equals(instId) && principal.getRole() != Role.SUPER_ADMIN) {
            throw ApiException.forbidden("Cross-institution access is denied.");
        }

        if (body.getStatus() != null) {
            req.setStatus(body.getStatus());
        }
        req.setResolutionNote(body.getResolutionNote());
        req.setReviewedBy(principal.getId());
        req.setUpdatedAt(Instant.now());

        if (req.getStatus() == PrivacyRequestStatus.APPROVED || req.getStatus() == PrivacyRequestStatus.COMPLETED) {
            if (req.getRequestType() == PrivacyRequestType.CORRECTION) {
                applyCorrection(req);
                req.setStatus(PrivacyRequestStatus.COMPLETED);
            } else if (req.getRequestType() == PrivacyRequestType.ERASURE) {
                applyPartialErasure(req);
            }
        }

        req = requestRepository.save(req);
        logAudit(instId, principal, "PRIVACY_REQUEST_REVIEWED", "PRIVACY_REQUEST", req.getId(), req.getStatus().name());
        return toRequestDto(req);
    }

    @Transactional
    public PrivacyDto.ComplaintDto createComplaint(PrivacyDto.CreateComplaintRequest body) {
        UserPrincipal principal = authService.currentPrincipal();
        if (body == null || body.getSubject() == null || body.getSubject().isBlank() || body.getDescription() == null || body.getDescription().isBlank()) {
            throw ApiException.badRequest("Subject and description are required.");
        }
        AppUser user = userRepository.findById(principal.getId())
                .orElseThrow(() -> ApiException.notFound("User not found."));
        String instId = resolveInstitution(user.getInstitutionId());
        Instant now = Instant.now();

        PrivacyComplaint c = PrivacyComplaint.builder()
                .id(IdUtil.uid("cmp"))
                .userId(user.getId())
                .institutionId(instId)
                .category(body.getCategory() != null ? body.getCategory() : "GENERAL")
                .subject(body.getSubject().trim())
                .description(body.getDescription().trim())
                .attachmentRef(body.getAttachmentRef())
                .status("OPEN")
                .createdAt(now)
                .updatedAt(now)
                .build();
        c = complaintRepository.save(c);
        logAudit(instId, principal, "GRIEVANCE_SUBMITTED", "PRIVACY_COMPLAINT", c.getId(), c.getCategory());
        return toComplaintDto(c);
    }

    @Transactional(readOnly = true)
    public List<PrivacyDto.ComplaintDto> getMyComplaints() {
        UserPrincipal principal = authService.currentPrincipal();
        if (isAdmin(principal)) {
            AppUser admin = userRepository.findById(principal.getId()).orElse(null);
            String instId = resolveInstitution(admin != null ? admin.getInstitutionId() : null);
            return complaintRepository.findByInstitutionIdOrderByCreatedAtDesc(instId).stream()
                    .map(this::toComplaintDto)
                    .toList();
        }
        return complaintRepository.findByUserIdOrderByCreatedAtDesc(principal.getId()).stream()
                .map(this::toComplaintDto)
                .toList();
    }

    @Transactional
    public PrivacyDto.ComplaintDto respondComplaint(String id, PrivacyDto.RespondComplaintRequest body) {
        UserPrincipal principal = requireAdmin();
        PrivacyComplaint c = complaintRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Complaint not found."));
        if (body.getStatus() != null) c.setStatus(body.getStatus());
        if (body.getResponseText() != null) c.setResponseText(body.getResponseText());
        c.setRespondedBy(principal.getId());
        c.setUpdatedAt(Instant.now());
        c = complaintRepository.save(c);
        logAudit(c.getInstitutionId(), principal, "GRIEVANCE_RESPONDED", "PRIVACY_COMPLAINT", c.getId(), c.getStatus());
        return toComplaintDto(c);
    }

    @Transactional
    public List<PrivacyDto.RetentionPolicyDto> getRetentionPolicies() {
        UserPrincipal principal = requireAdmin();
        AppUser admin = userRepository.findById(principal.getId()).orElse(null);
        String instId = resolveInstitution(admin != null ? admin.getInstitutionId() : null);
        List<DataRetentionPolicy> list = retentionRepository.findByInstitutionIdOrderByDataCategoryAsc(instId);
        if (list.isEmpty()) {
            list = seedDefaultRetentionPolicies(instId, principal.getId());
        }
        return list.stream().map(this::toRetentionDto).toList();
    }

    @Transactional
    public PrivacyDto.RetentionPolicyDto updateRetentionPolicy(PrivacyDto.RetentionUpdateRequest req) {
        UserPrincipal principal = requireAdmin();
        if (req.getDataCategory() == null || req.getDataCategory().isBlank()) {
            throw ApiException.badRequest("Data category is required.");
        }
        AppUser admin = userRepository.findById(principal.getId()).orElse(null);
        String instId = resolveInstitution(admin != null ? admin.getInstitutionId() : null);
        DataRetentionPolicy p = retentionRepository.findByInstitutionIdAndDataCategory(instId, req.getDataCategory())
                .orElseGet(() -> DataRetentionPolicy.builder()
                        .id(IdUtil.uid("ret"))
                        .institutionId(instId)
                        .dataCategory(req.getDataCategory())
                        .build());
        p.setRetentionDays(Math.max(0, req.getRetentionDays()));
        p.setLegalBasis(req.getLegalBasis() != null ? req.getLegalBasis() : "Institution-configured retention");
        p.setAutoDeleteEnabled(req.isAutoDeleteEnabled());
        p.setAnonymizeOnExpiry(req.isAnonymizeOnExpiry());
        p.setUpdatedBy(principal.getId());
        p.setUpdatedAt(Instant.now());
        p = retentionRepository.save(p);
        logAudit(instId, principal, "RETENTION_POLICY_UPDATED", "RETENTION_POLICY", p.getId(), p.getDataCategory());
        return toRetentionDto(p);
    }

    @Scheduled(cron = "0 0 2 * * *")
    @Transactional
    public Map<String, Object> runRetentionSweep() {
        int cleanedLogs = 0;
        List<DataRetentionPolicy> policies = retentionRepository.findAll();
        for (DataRetentionPolicy policy : policies) {
            if (!policy.isAutoDeleteEnabled() || policy.getRetentionDays() <= 0) continue;
            Instant cutoff = Instant.now().minus(policy.getRetentionDays(), ChronoUnit.DAYS);
            if ("CAMERA_DETECTIONS".equals(policy.getDataCategory())) {
                List<CameraDetectionLog> expired = detectionRepository.findAll().stream()
                        .filter(d -> d.getDetectedAt().isBefore(cutoff))
                        .toList();
                if (!expired.isEmpty()) {
                    detectionRepository.deleteAll(expired);
                    cleanedLogs += expired.size();
                }
            }
        }
        return Map.of("executedAt", Instant.now().toString(), "cleanedRecords", cleanedLogs);
    }

    @Transactional(readOnly = true)
    public List<PrivacyDto.IncidentDto> getIncidents() {
        UserPrincipal principal = requireAdmin();
        AppUser admin = userRepository.findById(principal.getId()).orElse(null);
        String instId = resolveInstitution(admin != null ? admin.getInstitutionId() : null);
        return incidentRepository.findByInstitutionIdOrderByDetectedAtDesc(instId).stream()
                .map(this::toIncidentDto)
                .toList();
    }

    @Transactional
    public PrivacyDto.IncidentDto createIncident(PrivacyDto.CreateIncidentRequest req) {
        UserPrincipal principal = requireAdmin();
        if (req.getTitle() == null || req.getTitle().isBlank()) {
            throw ApiException.badRequest("Incident title is required.");
        }
        AppUser admin = userRepository.findById(principal.getId()).orElse(null);
        String instId = resolveInstitution(admin != null ? admin.getInstitutionId() : null);
        Instant now = Instant.now();

        SecurityIncident inc = SecurityIncident.builder()
                .id(IdUtil.uid("inc"))
                .institutionId(instId)
                .title(req.getTitle().trim())
                .severity(req.getSeverity() != null ? req.getSeverity() : "MEDIUM")
                .affectedCategories(req.getAffectedCategories() != null ? req.getAffectedCategories() : "UNKNOWN")
                .affectedUserCount(Math.max(0, req.getAffectedUserCount()))
                .status("REPORTED")
                .containmentActions(req.getContainmentActions())
                .dpbNotified(false)
                .individualsNotified(false)
                .reportedBy(principal.getId())
                .detectedAt(now)
                .updatedAt(now)
                .build();
        inc = incidentRepository.save(inc);
        logAudit(instId, principal, "SECURITY_INCIDENT_CREATED", "SECURITY_INCIDENT", inc.getId(), inc.getSeverity());
        return toIncidentDto(inc);
    }

    @Transactional
    public PrivacyDto.IncidentDto updateIncident(String id, PrivacyDto.UpdateIncidentRequest req) {
        UserPrincipal principal = requireAdmin();
        SecurityIncident inc = incidentRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Security incident not found."));
        Instant now = Instant.now();
        if (req.getStatus() != null) inc.setStatus(req.getStatus());
        if (req.getContainmentActions() != null) inc.setContainmentActions(req.getContainmentActions());
        if (req.getRemediationDetails() != null) inc.setRemediationDetails(req.getRemediationDetails());
        if (Boolean.TRUE.equals(req.getDpbNotified()) && !inc.isDpbNotified()) {
            inc.setDpbNotified(true);
            inc.setDpbNotifiedAt(now);
        }
        if (Boolean.TRUE.equals(req.getIndividualsNotified()) && !inc.isIndividualsNotified()) {
            inc.setIndividualsNotified(true);
            inc.setIndividualsNotifiedAt(now);
        }
        inc.setUpdatedAt(now);
        inc = incidentRepository.save(inc);
        logAudit(inc.getInstitutionId(), principal, "SECURITY_INCIDENT_UPDATED", "SECURITY_INCIDENT", inc.getId(), inc.getStatus());
        return toIncidentDto(inc);
    }

    @Transactional(readOnly = true)
    public List<PrivacyDto.AuditLogDto> getAuditLogs() {
        UserPrincipal principal = requireAdmin();
        AppUser admin = userRepository.findById(principal.getId()).orElse(null);
        String instId = resolveInstitution(admin != null ? admin.getInstitutionId() : null);
        return auditRepository.findTop100ByInstitutionIdOrderByCreatedAtDesc(instId).stream()
                .map(a -> PrivacyDto.AuditLogDto.builder()
                        .id(a.getId())
                        .actorUserId(a.getActorUserId())
                        .actorRole(a.getActorRole())
                        .action(a.getAction())
                        .targetType(a.getTargetType())
                        .targetId(a.getTargetId())
                        .details(a.getDetails())
                        .createdAt(a.getCreatedAt())
                        .build())
                .toList();
    }

    private void applyCorrection(PrivacyRequest req) {
        if (req.getDetailsJson() == null) return;
        try {
            Map<String, Object> map = objectMapper.readValue(req.getDetailsJson(), new TypeReference<>() {});
            userRepository.findById(req.getUserId()).ifPresent(user -> {
                if (map.get("name") instanceof String n && !n.isBlank()) user.setName(n.trim());
                userRepository.save(user);
                if (user.getPersonId() != null && user.getRole() == Role.STUDENT) {
                    studentRepository.findById(user.getPersonId()).ifPresent(s -> {
                        if (map.get("name") instanceof String n && !n.isBlank()) s.setName(n.trim());
                        if (map.get("phone") instanceof String p && !p.isBlank()) s.setPhone(p.trim());
                        if (map.get("parentPhone") instanceof String pp && !pp.isBlank()) s.setParentPhone(pp.trim());
                        studentRepository.save(s);
                    });
                }
            });
        } catch (Exception ignored) {
        }
    }

    private void applyPartialErasure(PrivacyRequest req) {
        userRepository.findById(req.getUserId()).ifPresent(user -> {
            if (user.getPersonId() != null && user.getRole() == Role.STUDENT) {
                studentRepository.findById(user.getPersonId()).ifPresent(s -> {
                    s.setFaceDescriptorJson(null);
                    s.setFaceRegisteredAt(null);
                    studentRepository.save(s);
                });
            }
        });
    }

    private List<DataRetentionPolicy> seedDefaultRetentionPolicies(String instId, String actorId) {
        Instant now = Instant.now();
        List<DataRetentionPolicy> defaults = List.of(
                DataRetentionPolicy.builder().id(IdUtil.uid("ret")).institutionId(instId).dataCategory("CAMERA_DETECTIONS").retentionDays(90).legalBasis("Operational AI camera verification window").autoDeleteEnabled(false).anonymizeOnExpiry(true).updatedBy(actorId).updatedAt(now).build(),
                DataRetentionPolicy.builder().id(IdUtil.uid("ret")).institutionId(instId).dataCategory("PARENT_ALERT_LOGS").retentionDays(180).legalBasis("Parent communication auditability").autoDeleteEnabled(false).anonymizeOnExpiry(true).updatedBy(actorId).updatedAt(now).build(),
                DataRetentionPolicy.builder().id(IdUtil.uid("ret")).institutionId(instId).dataCategory("ATTENDANCE_RECORDS").retentionDays(0).legalBasis("Institutional academic record retention (requires admin review)").autoDeleteEnabled(false).anonymizeOnExpiry(false).updatedBy(actorId).updatedAt(now).build(),
                DataRetentionPolicy.builder().id(IdUtil.uid("ret")).institutionId(instId).dataCategory("CONSENT_RECORDS").retentionDays(0).legalBasis("DPDP Act compliance proof of consent/withdrawal").autoDeleteEnabled(false).anonymizeOnExpiry(false).updatedBy(actorId).updatedAt(now).build()
        );
        return retentionRepository.saveAll(defaults);
    }

    private void logAudit(String instId, UserPrincipal principal, String action, String targetType, String targetId, String details) {
        auditRepository.save(PrivacyAuditLog.builder()
                .id(IdUtil.uid("aud"))
                .institutionId(resolveInstitution(instId))
                .actorUserId(principal.getId())
                .actorRole(principal.getRole().name())
                .action(action)
                .targetType(targetType)
                .targetId(targetId)
                .details(details)
                .createdAt(Instant.now())
                .build());
    }

    private PrivacyDto.PurposeInfo findPurpose(String code) {
        return PURPOSES.stream()
                .filter(p -> p.getPurposeCode().equals(code))
                .findFirst()
                .orElseThrow(() -> ApiException.badRequest("Unknown purpose code: " + code));
    }

    private boolean isAdmin(UserPrincipal p) {
        return p.getRole() == Role.ADMIN || p.getRole() == Role.INSTITUTION_ADMIN || p.getRole() == Role.SUPER_ADMIN;
    }

    private UserPrincipal requireAdmin() {
        UserPrincipal p = authService.currentPrincipal();
        if (!isAdmin(p)) {
            throw ApiException.forbidden("Administrator access required.");
        }
        return p;
    }

    private String resolveInstitution(String raw) {
        return (raw == null || raw.isBlank()) ? DEFAULT_INSTITUTION : raw;
    }

    private PrivacyDto.ConsentRecordDto toConsentDto(ConsentRecord c) {
        return PrivacyDto.ConsentRecordDto.builder()
                .id(c.getId())
                .purposeCode(c.getPurposeCode())
                .purposeTitle(c.getPurposeTitle())
                .noticeVersion(c.getNoticeVersion())
                .lawfulBasis(c.getLawfulBasis())
                .status(c.getStatus())
                .grantedAt(c.getGrantedAt())
                .withdrawnAt(c.getWithdrawnAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }

    private PrivacyDto.PrivacyRequestDto toRequestDto(PrivacyRequest r) {
        return PrivacyDto.PrivacyRequestDto.builder()
                .id(r.getId())
                .userId(r.getUserId())
                .institutionId(r.getInstitutionId())
                .requestType(r.getRequestType())
                .status(r.getStatus())
                .detailsJson(r.getDetailsJson())
                .retentionCheckNote(r.getRetentionCheckNote())
                .resolutionNote(r.getResolutionNote())
                .reviewedBy(r.getReviewedBy())
                .createdAt(r.getCreatedAt())
                .updatedAt(r.getUpdatedAt())
                .build();
    }

    private PrivacyDto.ComplaintDto toComplaintDto(PrivacyComplaint c) {
        return PrivacyDto.ComplaintDto.builder()
                .id(c.getId())
                .userId(c.getUserId())
                .institutionId(c.getInstitutionId())
                .category(c.getCategory())
                .subject(c.getSubject())
                .description(c.getDescription())
                .attachmentRef(c.getAttachmentRef())
                .status(c.getStatus())
                .responseText(c.getResponseText())
                .respondedBy(c.getRespondedBy())
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }

    private PrivacyDto.RetentionPolicyDto toRetentionDto(DataRetentionPolicy p) {
        return PrivacyDto.RetentionPolicyDto.builder()
                .id(p.getId())
                .institutionId(p.getInstitutionId())
                .dataCategory(p.getDataCategory())
                .retentionDays(p.getRetentionDays())
                .legalBasis(p.getLegalBasis())
                .autoDeleteEnabled(p.isAutoDeleteEnabled())
                .anonymizeOnExpiry(p.isAnonymizeOnExpiry())
                .updatedAt(p.getUpdatedAt())
                .build();
    }

    private PrivacyDto.IncidentDto toIncidentDto(SecurityIncident i) {
        return PrivacyDto.IncidentDto.builder()
                .id(i.getId())
                .institutionId(i.getInstitutionId())
                .title(i.getTitle())
                .severity(i.getSeverity())
                .affectedCategories(i.getAffectedCategories())
                .affectedUserCount(i.getAffectedUserCount())
                .status(i.getStatus())
                .containmentActions(i.getContainmentActions())
                .remediationDetails(i.getRemediationDetails())
                .dpbNotified(i.isDpbNotified())
                .dpbNotifiedAt(i.getDpbNotifiedAt())
                .individualsNotified(i.isIndividualsNotified())
                .individualsNotifiedAt(i.getIndividualsNotifiedAt())
                .reportedBy(i.getReportedBy())
                .detectedAt(i.getDetectedAt())
                .updatedAt(i.getUpdatedAt())
                .build();
    }
}
