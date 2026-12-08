package com.attendify.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(
        name = "data_retention_policies",
        uniqueConstraints = @UniqueConstraint(columnNames = {"institution_id", "data_category"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DataRetentionPolicy {

    @Id
    @Column(length = 96)
    private String id;

    @Column(name = "institution_id", nullable = false, length = 64)
    private String institutionId;

    @Column(name = "data_category", nullable = false, length = 80)
    private String dataCategory;

    @Column(nullable = false)
    private int retentionDays; // 0 = institution-defined / indefinite legal hold

    @Column(nullable = false, length = 200)
    private String legalBasis;

    @Column(nullable = false)
    private boolean autoDeleteEnabled;

    @Column(nullable = false)
    private boolean anonymizeOnExpiry;

    @Column(length = 64)
    private String updatedBy;

    @Column(nullable = false)
    private Instant updatedAt;
}
