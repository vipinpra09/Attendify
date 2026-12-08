package com.attendify;

import com.attendify.entity.AppUser;
import com.attendify.entity.CollegeClass;
import com.attendify.entity.Student;
import com.attendify.enums.Role;
import com.attendify.repository.CollegeClassRepository;
import com.attendify.repository.StudentRepository;
import com.attendify.repository.UserRepository;
import com.attendify.util.JwtUtil;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:attendify_dpdp_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "jwt.secret=test-secret-key-at-least-32-characters-long-1234"
})
class PrivacyComplianceTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private StudentRepository studentRepository;
    @Autowired private CollegeClassRepository classRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtUtil jwtUtil;
    @Autowired private ObjectMapper objectMapper;

    private String student1Token;
    private String student2Token;
    private String adminInst1Token;
    private String adminInst2Token;

    @BeforeEach
    void setup() {
        if (!userRepository.existsByEmailIgnoreCase("stu1.dpdp@test.edu")) {
            CollegeClass cls = classRepository.save(CollegeClass.builder()
                    .id("cls_dpdp_1").name("DPDP-3A").branch("CSE").semester(3).section("A").academicYear("2026").institutionId("inst_1").build());

            studentRepository.save(Student.builder()
                    .id("stu_dpdp_1").enrollmentNo("DPDP001").name("Student One")
                    .email("stu1.dpdp@test.edu").phone("9800000001").branch("CSE").semester(3).section("A")
                    .collegeClass(cls).active(true).institutionId("inst_1").build());
            studentRepository.save(Student.builder()
                    .id("stu_dpdp_2").enrollmentNo("DPDP002").name("Student Two")
                    .email("stu2.dpdp@test.edu").phone("9800000002").branch("CSE").semester(3).section("A")
                    .collegeClass(cls).active(true).institutionId("inst_2").build());

            userRepository.save(AppUser.builder()
                    .id("u_dpdp_s1").name("Student One").email("stu1.dpdp@test.edu")
                    .passwordHash(passwordEncoder.encode("pass1234")).role(Role.STUDENT).personId("stu_dpdp_1").institutionId("inst_1").createdAt(Instant.now()).build());
            userRepository.save(AppUser.builder()
                    .id("u_dpdp_s2").name("Student Two").email("stu2.dpdp@test.edu")
                    .passwordHash(passwordEncoder.encode("pass1234")).role(Role.STUDENT).personId("stu_dpdp_2").institutionId("inst_2").createdAt(Instant.now()).build());
            userRepository.save(AppUser.builder()
                    .id("u_dpdp_a1").name("Admin One").email("admin1.dpdp@test.edu")
                    .passwordHash(passwordEncoder.encode("pass1234")).role(Role.INSTITUTION_ADMIN).institutionId("inst_1").createdAt(Instant.now()).build());
            userRepository.save(AppUser.builder()
                    .id("u_dpdp_a2").name("Admin Two").email("admin2.dpdp@test.edu")
                    .passwordHash(passwordEncoder.encode("pass1234")).role(Role.INSTITUTION_ADMIN).institutionId("inst_2").createdAt(Instant.now()).build());
        }

        student1Token = jwtUtil.generateToken(userRepository.findById("u_dpdp_s1").orElseThrow());
        student2Token = jwtUtil.generateToken(userRepository.findById("u_dpdp_s2").orElseThrow());
        adminInst1Token = jwtUtil.generateToken(userRepository.findById("u_dpdp_a1").orElseThrow());
        adminInst2Token = jwtUtil.generateToken(userRepository.findById("u_dpdp_a2").orElseThrow());
    }

    @Test
    void unauthorizedUserCannotAccessMyDataOrExport() throws Exception {
        mockMvc.perform(get("/api/privacy/my-data")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/privacy/data-export")).andExpect(status().isUnauthorized());
    }

    @Test
    void consentGrantAndWithdrawLifecycleWorks() throws Exception {
        mockMvc.perform(post("/api/privacy/consents")
                        .header("Authorization", "Bearer " + student1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purposeCode\":\"AI_CAMERA_ATTENDANCE\",\"noticeVersion\":\"2025.1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("GRANTED"));

        mockMvc.perform(post("/api/privacy/consents/withdraw")
                        .header("Authorization", "Bearer " + student1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purposeCode\":\"AI_CAMERA_ATTENDANCE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("WITHDRAWN"));
    }

    @Test
    void studentCannotAccessAnotherStudentsRequestOrAdminEndpoints() throws Exception {
        String body = objectMapper.writeValueAsString(Map.of("requestType", "CORRECTION", "details", Map.of("phone", "9999999999")));
        String resp = mockMvc.perform(post("/api/privacy/requests")
                        .header("Authorization", "Bearer " + student1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        String reqId = objectMapper.readTree(resp).get("id").asText();

        // IDOR check: student2 cannot view student1's request
        mockMvc.perform(get("/api/privacy/requests/" + reqId)
                        .header("Authorization", "Bearer " + student2Token))
                .andExpect(status().isForbidden());

        // Cross-institution isolation: admin of inst_2 cannot review inst_1 request
        mockMvc.perform(put("/api/admin/privacy/requests/" + reqId)
                        .header("Authorization", "Bearer " + adminInst2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"APPROVED\"}"))
                .andExpect(status().isForbidden());

        // Student cannot access admin security incidents or camera faces
        mockMvc.perform(get("/api/admin/security/incidents")
                        .header("Authorization", "Bearer " + student1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/smart-attendance/faces")
                        .header("Authorization", "Bearer " + student1Token))
                .andExpect(status().isForbidden());
    }

    @Test
    void dataExportGrievanceRetentionAndIncidentWorkflowsWork() throws Exception {
        mockMvc.perform(post("/api/privacy/data-export?format=JSON")
                        .header("Authorization", "Bearer " + student1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("stu1.dpdp@test.edu"));

        mockMvc.perform(post("/api/privacy/complaints")
                        .header("Authorization", "Bearer " + student1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category\":\"AI_CAMERA_DISPUTE\",\"subject\":\"Camera missed me\",\"description\":\"Was seated in row 2\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OPEN"));

        mockMvc.perform(get("/api/admin/privacy/retention")
                        .header("Authorization", "Bearer " + adminInst1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(4))));

        mockMvc.perform(post("/api/admin/security/incidents")
                        .header("Authorization", "Bearer " + adminInst1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Unauthorized export probe\",\"severity\":\"HIGH\",\"affectedCategories\":\"NONE\",\"affectedUserCount\":0}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REPORTED"));
    }
}
