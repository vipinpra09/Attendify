package com.attendify.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
        name = "parent_alert_logs",
        uniqueConstraints = @UniqueConstraint(columnNames = {"student_id", "date", "slot_index", "channel"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ParentAlertLog {

    @Id
    @Column(length = 96)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id", nullable = false)
    private Student student;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "class_id", nullable = false)
    private CollegeClass collegeClass;

    @Column(nullable = false)
    private LocalDate date;

    @Column(name = "slot_index", nullable = false)
    private int slotIndex;

    @Column(length = 30)
    private String timeSlot;

    @Column(length = 64)
    private String subjectCode;

    @Column(length = 120)
    private String subjectName;

    @Column(nullable = false, length = 20)
    private String channel; // SMS or CALL

    @Column(nullable = false, length = 40)
    private String recipientPhone;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String message;

    @Column(nullable = false, length = 20)
    private String status; // SENT, SIMULATED, FAILED

    @Column(length = 120)
    private String providerSid;

    @Column(columnDefinition = "TEXT")
    private String errorMessage;

    @Column(nullable = false)
    private Instant createdAt;
}
