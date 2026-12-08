package com.attendify.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "security_incidents", indexes = {
        @Index(name = "idx_incident_inst", columnList = "institution_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SecurityIncident {

    @Id
    @Column(length = 96)
    private String id;

    @Column(name = "institution_id", nullable = false, length = 64)
    private String institutionId;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, length = 20)
    private String severity; // LOW, MEDIUM, HIGH, CRITICAL

    @Column(nullable = false, length = 255)
    private String affectedCategories;

    @Column(nullable = false)
    private int affectedUserCount;

    @Column(nullable = false, length = 30)
    private String status; // REPORTED, CONTAINED, INVESTIGATING, RESOLVED

    @Column(columnDefinition = "TEXT")
    private String containmentActions;

    @Column(columnDefinition = "TEXT")
    private String remediationDetails;

    @Column(nullable = false)
    private boolean dpbNotified;

    private Instant dpbNotifiedAt;

    @Column(nullable = false)
    private boolean individualsNotified;

    private Instant individualsNotifiedAt;

    @Column(length = 64)
    private String reportedBy;

    @Column(nullable = false)
    private Instant detectedAt;

    @Column(nullable = false)
    private Instant updatedAt;
}
