package com.attendify.entity;

import com.attendify.enums.AlertChannel;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "students")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Student {

    @Id
    @Column(length = 64)
    private String id;

    @Column(nullable = false, unique = true)
    private String enrollmentNo;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String phone;

    @Column(nullable = false)
    private String branch;

    @Column(nullable = false)
    private int semester;

    @Column(nullable = false)
    private String section;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "class_id")
    private CollegeClass collegeClass;

    @Column(nullable = false)
    private boolean active;

    @Column(length = 120)
    private String parentName;

    @Column(length = 30)
    private String parentPhone;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private AlertChannel parentAlertChannel;

    @Column(columnDefinition = "TEXT")
    private String faceDescriptorJson;

    private Instant faceRegisteredAt;

    @Column(length = 64)
    private String institutionId;

    private Boolean isMinor;

    @Column(length = 120)
    private String guardianName;

    private Instant guardianVerifiedAt;
}
