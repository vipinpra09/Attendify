package com.attendify.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
        name = "camera_detection_logs",
        uniqueConstraints = @UniqueConstraint(columnNames = {"student_id", "date", "slot_index"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CameraDetectionLog {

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

    @Column(nullable = false)
    private double confidence;

    @Column(nullable = false)
    private Instant detectedAt;
}
