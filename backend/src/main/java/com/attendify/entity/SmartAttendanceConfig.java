package com.attendify.entity;

import com.attendify.enums.AlertChannel;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "smart_attendance_configs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SmartAttendanceConfig {

    @Id
    @Column(length = 64)
    private String id; // "default" or classId

    @Column(nullable = false)
    private boolean enabled;

    @Column(nullable = false)
    private int graceMinutesAfterStart;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AlertChannel defaultAlertChannel;

    @Column(nullable = false)
    private boolean autoMarkAbsent;

    @Column(nullable = false)
    private boolean autoCreateNotice;

    @Column(length = 40)
    private String timezone;

    @Column(nullable = false)
    private Instant updatedAt;
}
