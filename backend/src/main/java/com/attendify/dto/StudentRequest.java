package com.attendify.dto;

import com.attendify.enums.AlertChannel;
import lombok.Data;

@Data
public class StudentRequest {
    private String enrollmentNo;
    private String name;
    private String email;
    private String password;
    private String phone;
    private String parentName;
    private String parentPhone;
    private AlertChannel parentAlertChannel;
    private String branch;
    private Integer semester;
    private String section;
    private String classId;
    private Boolean active;
}
