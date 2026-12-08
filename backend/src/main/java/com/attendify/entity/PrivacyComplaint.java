package com.attendify.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "privacy_complaints", indexes = {
        @Index(name = "idx_complaint_user", columnList = "user_id"),
        @Index(name = "idx_complaint_inst", columnList = "institution_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PrivacyComplaint {

    @Id
    @Column(length = 96)
    private String id;

    @Column(name = "user_id", nullable = false, length = 64)
    private String userId;

    @Column(name = "institution_id", nullable = false, length = 64)
    private String institutionId;

    @Column(nullable = false, length = 60)
    private String category;

    @Column(nullable = false, length = 200)
    private String subject;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(length = 255)
    private String attachmentRef;

    @Column(nullable = false, length = 30)
    private String status; // OPEN, INVESTIGATING, RESOLVED, ESCALATED

    @Column(columnDefinition = "TEXT")
    private String responseText;

    @Column(length = 64)
    private String respondedBy;

    @Column(nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;
}
