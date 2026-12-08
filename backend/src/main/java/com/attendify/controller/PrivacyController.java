package com.attendify.controller;

import com.attendify.dto.PrivacyDto;
import com.attendify.service.PrivacyService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class PrivacyController {

    private final PrivacyService privacyService;

    @GetMapping("/api/privacy/policy")
    public PrivacyDto.PolicyMetadataDto getPolicy() {
        return privacyService.getPolicyMetadata();
    }

    @GetMapping("/api/privacy/my-data")
    public PrivacyDto.MyDataDto getMyData() {
        return privacyService.getMyData();
    }

    @PostMapping("/api/privacy/data-export")
    public Map<String, Object> exportData(@RequestParam(defaultValue = "JSON") String format) {
        return privacyService.exportMyData(format);
    }

    @GetMapping("/api/privacy/consents")
    public List<PrivacyDto.ConsentRecordDto> getConsents() {
        return privacyService.getMyConsents();
    }

    @PostMapping("/api/privacy/consents")
    public PrivacyDto.ConsentRecordDto grantConsent(@RequestBody PrivacyDto.ConsentActionRequest req) {
        return privacyService.grantConsent(req);
    }

    @PostMapping("/api/privacy/consents/withdraw")
    public PrivacyDto.ConsentRecordDto withdrawConsent(@RequestBody PrivacyDto.ConsentActionRequest req) {
        return privacyService.withdrawConsent(req);
    }

    @PostMapping("/api/privacy/requests")
    public PrivacyDto.PrivacyRequestDto createRequest(@RequestBody PrivacyDto.CreatePrivacyRequest req) {
        return privacyService.createRequest(req);
    }

    @GetMapping("/api/privacy/requests")
    public List<PrivacyDto.PrivacyRequestDto> listRequests() {
        return privacyService.getMyRequests();
    }

    @GetMapping("/api/privacy/requests/{id}")
    public PrivacyDto.PrivacyRequestDto getRequest(@PathVariable String id) {
        return privacyService.getRequestById(id);
    }

    @PutMapping("/api/admin/privacy/requests/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN')")
    public PrivacyDto.PrivacyRequestDto reviewRequest(
            @PathVariable String id,
            @RequestBody PrivacyDto.ReviewPrivacyRequest req) {
        return privacyService.reviewRequest(id, req);
    }

    @PostMapping("/api/privacy/complaints")
    public PrivacyDto.ComplaintDto createComplaint(@RequestBody PrivacyDto.CreateComplaintRequest req) {
        return privacyService.createComplaint(req);
    }

    @GetMapping("/api/privacy/complaints")
    public List<PrivacyDto.ComplaintDto> listComplaints() {
        return privacyService.getMyComplaints();
    }

    @PutMapping("/api/admin/privacy/complaints/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN')")
    public PrivacyDto.ComplaintDto respondComplaint(
            @PathVariable String id,
            @RequestBody PrivacyDto.RespondComplaintRequest req) {
        return privacyService.respondComplaint(id, req);
    }

    @GetMapping("/api/admin/privacy/retention")
    @PreAuthorize("hasAnyRole('ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN')")
    public List<PrivacyDto.RetentionPolicyDto> getRetentionPolicies() {
        return privacyService.getRetentionPolicies();
    }

    @PutMapping("/api/admin/privacy/retention")
    @PreAuthorize("hasAnyRole('ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN')")
    public PrivacyDto.RetentionPolicyDto updateRetentionPolicy(@RequestBody PrivacyDto.RetentionUpdateRequest req) {
        return privacyService.updateRetentionPolicy(req);
    }

    @PostMapping("/api/admin/privacy/retention/run")
    @PreAuthorize("hasAnyRole('ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN')")
    public Map<String, Object> runRetentionNow() {
        return privacyService.runRetentionSweep();
    }

    @GetMapping("/api/admin/security/incidents")
    @PreAuthorize("hasAnyRole('ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN')")
    public List<PrivacyDto.IncidentDto> listIncidents() {
        return privacyService.getIncidents();
    }

    @PostMapping("/api/admin/security/incidents")
    @PreAuthorize("hasAnyRole('ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN')")
    public PrivacyDto.IncidentDto createIncident(@RequestBody PrivacyDto.CreateIncidentRequest req) {
        return privacyService.createIncident(req);
    }

    @PutMapping("/api/admin/security/incidents/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN')")
    public PrivacyDto.IncidentDto updateIncident(
            @PathVariable String id,
            @RequestBody PrivacyDto.UpdateIncidentRequest req) {
        return privacyService.updateIncident(id, req);
    }

    @GetMapping("/api/admin/privacy/audit-logs")
    @PreAuthorize("hasAnyRole('ADMIN', 'INSTITUTION_ADMIN', 'SUPER_ADMIN')")
    public List<PrivacyDto.AuditLogDto> getAuditLogs() {
        return privacyService.getAuditLogs();
    }
}
