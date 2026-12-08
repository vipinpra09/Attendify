package com.attendify.entity;

import com.attendify.enums.PrivacyRequestStatus;
import com.attendify.enums.PrivacyRequestType;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "privacy_requests", indexes = {
        @Index(name = "idx_priv_req_user", columnList = "user_id"),
        @Index(name = "idx_priv_req_inst", columnList = "institution_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PrivacyRequest {

    @Id
    @Column(length = 96)
    private String id;

    @Column(name = "user_id", nullable = false, length = 64)
    private String userId;

    @Column(name = "institution_id", nullable = false, length = 64)
    private String institutionId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private PrivacyRequestType requestType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PrivacyRequestStatus status;

    @Column(columnDefinition = "TEXT")
    private String detailsJson;

    @Column(columnDefinition = "TEXT")
    private String retentionCheckNote;

    @Column(columnDefinition = "TEXT")
    private String resolutionNote;

    @Column(length = 64)
    private String reviewedBy;

    @Column(nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;
}
