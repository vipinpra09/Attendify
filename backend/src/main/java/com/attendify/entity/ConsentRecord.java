package com.attendify.entity;

import com.attendify.enums.ConsentStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "consent_records", indexes = {
        @Index(name = "idx_consent_user", columnList = "user_id"),
        @Index(name = "idx_consent_inst", columnList = "institution_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConsentRecord {

    @Id
    @Column(length = 96)
    private String id;

    @Column(name = "user_id", nullable = false, length = 64)
    private String userId;

    @Column(name = "institution_id", nullable = false, length = 64)
    private String institutionId;

    @Column(nullable = false, length = 80)
    private String purposeCode;

    @Column(nullable = false, length = 200)
    private String purposeTitle;

    @Column(nullable = false, length = 40)
    private String noticeVersion;

    @Column(nullable = false, length = 60)
    private String lawfulBasis; // CONSENT, LEGITIMATE_USE, LEGAL_OBLIGATION

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ConsentStatus status;

    private Instant grantedAt;

    private Instant withdrawnAt;

    @Column(length = 64)
    private String ipAddress;

    @Column(nullable = false)
    private Instant updatedAt;
}
