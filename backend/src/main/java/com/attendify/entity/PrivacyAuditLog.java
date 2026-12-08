package com.attendify.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "privacy_audit_logs", indexes = {
        @Index(name = "idx_audit_inst", columnList = "institution_id"),
        @Index(name = "idx_audit_actor", columnList = "actor_user_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PrivacyAuditLog {

    @Id
    @Column(length = 96)
    private String id;

    @Column(name = "institution_id", nullable = false, length = 64)
    private String institutionId;

    @Column(name = "actor_user_id", nullable = false, length = 64)
    private String actorUserId;

    @Column(nullable = false, length = 30)
    private String actorRole;

    @Column(nullable = false, length = 80)
    private String action;

    @Column(length = 60)
    private String targetType;

    @Column(length = 96)
    private String targetId;

    @Column(columnDefinition = "TEXT")
    private String details;

    @Column(nullable = false)
    private Instant createdAt;
}
