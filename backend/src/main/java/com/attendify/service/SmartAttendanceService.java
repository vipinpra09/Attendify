package com.attendify.service;

import com.attendify.dto.SmartAttendanceDto;
import com.attendify.entity.*;
import com.attendify.enums.AlertChannel;
import com.attendify.enums.AttendanceStatus;
import com.attendify.enums.NoticeTargetType;
import com.attendify.enums.Role;
import com.attendify.exception.ApiException;
import com.attendify.repository.*;
import com.attendify.security.UserPrincipal;
import com.attendify.util.IdUtil;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class SmartAttendanceService {

    private static final String DEFAULT_CONFIG_ID = "default";
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");

    private final SmartAttendanceConfigRepository configRepository;
    private final CameraDetectionLogRepository detectionRepository;
    private final ParentAlertLogRepository alertLogRepository;
    private final StudentRepository studentRepository;
    private final CollegeClassRepository classRepository;
    private final TimeTableRepository timeTableRepository;
    private final SubjectRepository subjectRepository;
    private final AttendanceRecordRepository attendanceRepository;
    private final NoticeRepository noticeRepository;
    private final ParentNotificationService notificationService;
    private final AuthService authService;
    private final ObjectMapper objectMapper;

    @Transactional
    public SmartAttendanceDto.ConfigDto getConfig() {
        SmartAttendanceConfig cfg = getOrCreateConfig();
        return toConfigDto(cfg);
    }

    @Transactional
    public SmartAttendanceDto.ConfigDto updateConfig(SmartAttendanceDto.ConfigUpdateRequest req) {
        requireAdminOrTeacher();
        SmartAttendanceConfig cfg = getOrCreateConfig();
        if (req.getEnabled() != null) cfg.setEnabled(req.getEnabled());
        if (req.getGraceMinutesAfterStart() != null) {
            int mins = Math.max(1, Math.min(60, req.getGraceMinutesAfterStart()));
            cfg.setGraceMinutesAfterStart(mins);
        }
        if (req.getDefaultAlertChannel() != null) cfg.setDefaultAlertChannel(req.getDefaultAlertChannel());
        if (req.getAutoMarkAbsent() != null) cfg.setAutoMarkAbsent(req.getAutoMarkAbsent());
        if (req.getAutoCreateNotice() != null) cfg.setAutoCreateNotice(req.getAutoCreateNotice());
        if (req.getTimezone() != null && !req.getTimezone().isBlank()) {
            try {
                ZoneId.of(req.getTimezone().trim());
                cfg.setTimezone(req.getTimezone().trim());
            } catch (Exception ex) {
                throw ApiException.badRequest("Invalid timezone: " + req.getTimezone());
            }
        }
        cfg.setUpdatedAt(Instant.now());
        return toConfigDto(configRepository.save(cfg));
    }

    @Transactional(readOnly = true)
    public List<SmartAttendanceDto.StudentFaceDto> getStudentFaces(String requestedClassId) {
        requireAdminOrTeacher();
        CollegeClass cls = resolveClass(requestedClassId);
        List<Student> students = studentRepository.findByCollegeClass_IdAndActiveTrueOrderByEnrollmentNoAsc(cls.getId());
        return students.stream().map(this::toStudentFaceDto).toList();
    }

    @Transactional
    public SmartAttendanceDto.StudentFaceDto enrollFace(String studentId, SmartAttendanceDto.EnrollFaceRequest req) {
        requireAdminOrTeacher();
        if (req == null || req.getDescriptor() == null || req.getDescriptor().size() < 64) {
            throw ApiException.badRequest("Valid face descriptor (128-d embedding) is required.");
        }
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> ApiException.notFound("Student not found: " + studentId));
        try {
            student.setFaceDescriptorJson(objectMapper.writeValueAsString(req.getDescriptor()));
        } catch (Exception e) {
            throw ApiException.badRequest("Failed to serialize face descriptor.");
        }
        student.setFaceRegisteredAt(Instant.now());
        return toStudentFaceDto(studentRepository.save(student));
    }

    @Transactional
    public List<SmartAttendanceDto.DetectionLogDto> recordDetections(SmartAttendanceDto.RecordDetectionRequest req) {
        requireAdminOrTeacher();
        if (req == null || req.getDetections() == null || req.getDetections().isEmpty()) {
            throw ApiException.badRequest("At least one detection is required.");
        }
        SmartAttendanceConfig cfg = getOrCreateConfig();
        ZoneId zone = safeZone(cfg.getTimezone());
        CollegeClass cls = resolveClass(req.getClassId());
        LocalDate date = parseDateOrToday(req.getDate(), zone);
        List<TimeTableEntry> dayEntries = getEntriesForDay(cls.getId(), date.getDayOfWeek().name());

        int slotIndex = req.getSlotIndex() != null
                ? req.getSlotIndex()
                : resolveCurrentOrNearestSlot(dayEntries, LocalTime.now(zone));

        TimeTableEntry slotEntry = dayEntries.stream()
                .filter(e -> e.getSlotIndex() == slotIndex)
                .findFirst()
                .orElse(null);

        Subject resolvedSubject = slotEntry != null ? resolveSubject(slotEntry.getSubjectCode()) : null;
        List<SmartAttendanceDto.DetectionLogDto> savedDtos = new ArrayList<>();

        for (SmartAttendanceDto.DetectionItem item : req.getDetections()) {
            if (item.getStudentId() == null || item.getStudentId().isBlank()) continue;
            Student student = studentRepository.findById(item.getStudentId()).orElse(null);
            if (student == null) continue;

            CameraDetectionLog logEntry = detectionRepository
                    .findByStudent_IdAndDateAndSlotIndex(student.getId(), date, slotIndex)
                    .orElseGet(() -> CameraDetectionLog.builder()
                            .id(IdUtil.uid("cdl"))
                            .student(student)
                            .collegeClass(cls)
                            .date(date)
                            .slotIndex(slotIndex)
                            .timeSlot(slotEntry != null ? slotEntry.getTimeSlot() : "Slot " + slotIndex)
                            .subjectCode(slotEntry != null ? slotEntry.getSubjectCode() : null)
                            .confidence(item.getConfidence())
                            .detectedAt(Instant.now())
                            .build());

            if (item.getConfidence() > logEntry.getConfidence()) {
                logEntry.setConfidence(item.getConfidence());
            }
            logEntry.setDetectedAt(Instant.now());
            logEntry = detectionRepository.save(logEntry);
            savedDtos.add(toDetectionDto(logEntry));

            if (resolvedSubject != null) {
                upsertAttendance(student, resolvedSubject, cls, date, AttendanceStatus.PRESENT);
            }
        }
        return savedDtos;
    }

    @Transactional
    public SmartAttendanceDto.EvaluateResponse evaluateManual(SmartAttendanceDto.EvaluateRequest req) {
        requireAdminOrTeacher();
        SmartAttendanceConfig cfg = getOrCreateConfig();
        ZoneId zone = safeZone(cfg.getTimezone());
        CollegeClass cls = resolveClass(req != null ? req.getClassId() : null);
        LocalDate date = parseDateOrToday(req != null ? req.getDate() : null, zone);
        List<TimeTableEntry> dayEntries = getEntriesForDay(cls.getId(), date.getDayOfWeek().name());

        int slotIndex = (req != null && req.getSlotIndex() != null)
                ? req.getSlotIndex()
                : resolveCurrentOrNearestSlot(dayEntries, LocalTime.now(zone));
        boolean forceResend = req != null && req.isForceResend();

        return evaluateSlotInternal(cls, date, slotIndex, cfg, forceResend);
    }

    @Transactional(readOnly = true)
    public SmartAttendanceDto.StatusDto getStatus(String requestedClassId, String dateStr) {
        UserPrincipal principal = authService.currentPrincipal();
        if (principal.getRole() == Role.STUDENT) {
            throw ApiException.forbidden("Students cannot access Smart Camera console.");
        }
        SmartAttendanceConfig cfg = getOrCreateConfig();
        ZoneId zone = safeZone(cfg.getTimezone());
        CollegeClass cls = resolveClass(requestedClassId);
        LocalDate date = parseDateOrToday(dateStr, zone);
        LocalTime now = LocalTime.now(zone);
        String dayName = date.getDayOfWeek().name();

        List<Student> students = studentRepository.findByCollegeClass_IdAndActiveTrueOrderByEnrollmentNoAsc(cls.getId());
        int enrolledFaces = (int) students.stream()
                .filter(s -> s.getFaceDescriptorJson() != null && !s.getFaceDescriptorJson().isBlank())
                .count();

        List<TimeTableEntry> dayEntries = getEntriesForDay(cls.getId(), dayName);
        List<CameraDetectionLog> todayDetections = detectionRepository
                .findByCollegeClass_IdAndDateOrderByDetectedAtDesc(cls.getId(), date);

        Map<Integer, Long> countBySlot = todayDetections.stream()
                .collect(Collectors.groupingBy(CameraDetectionLog::getSlotIndex, Collectors.counting()));

        Integer activeSlot = null;
        List<SmartAttendanceDto.SlotSummaryDto> slotSummaries = new ArrayList<>();
        for (TimeTableEntry e : dayEntries) {
            LocalTime[] bounds = parseTimeSlot(e.getTimeSlot());
            boolean activeNow = bounds != null && !now.isBefore(bounds[0]) && !now.isAfter(bounds[1]);
            if (activeNow && !e.isBreak()) {
                activeSlot = e.getSlotIndex();
            }
            boolean graceElapsed = bounds != null && !now.isBefore(bounds[0].plusMinutes(cfg.getGraceMinutesAfterStart()));
            slotSummaries.add(SmartAttendanceDto.SlotSummaryDto.builder()
                    .slotIndex(e.getSlotIndex())
                    .timeSlot(e.getTimeSlot())
                    .subjectCode(e.getSubjectCode())
                    .subjectName(e.getSubjectName())
                    .teacherName(e.getTeacherName())
                    .isBreak(e.isBreak())
                    .activeNow(activeNow)
                    .graceElapsed(graceElapsed)
                    .detectedCount(countBySlot.getOrDefault(e.getSlotIndex(), 0L).intValue())
                    .build());
        }

        if (activeSlot == null && !dayEntries.isEmpty()) {
            activeSlot = resolveCurrentOrNearestSlot(dayEntries, now);
        }
        int detectedInActive = activeSlot != null ? countBySlot.getOrDefault(activeSlot, 0L).intValue() : 0;

        return SmartAttendanceDto.StatusDto.builder()
                .classId(cls.getId())
                .className(cls.getName())
                .date(date.toString())
                .dayOfWeek(dayName)
                .currentTime(now.format(TIME_FMT))
                .activeSlotIndex(activeSlot)
                .totalStudents(students.size())
                .enrolledFaces(enrolledFaces)
                .detectedInActiveSlot(detectedInActive)
                .config(toConfigDto(cfg))
                .todaySlots(slotSummaries)
                .recentDetections(todayDetections.stream().limit(25).map(this::toDetectionDto).toList())
                .build();
    }

    @Transactional(readOnly = true)
    public List<SmartAttendanceDto.ParentAlertDto> getAlerts(String classId, String dateStr) {
        UserPrincipal principal = authService.currentPrincipal();
        List<ParentAlertLog> logs;
        if (principal.getRole() == Role.STUDENT) {
            String stuId = principal.getPersonId();
            logs = stuId != null ? alertLogRepository.findByStudent_IdOrderByCreatedAtDesc(stuId) : List.of();
        } else if (classId != null && !classId.isBlank() && dateStr != null && !dateStr.isBlank()) {
            logs = alertLogRepository.findByCollegeClass_IdAndDateOrderByCreatedAtDesc(classId, LocalDate.parse(dateStr));
        } else if (classId != null && !classId.isBlank()) {
            logs = alertLogRepository.findByCollegeClass_IdOrderByCreatedAtDesc(classId);
        } else {
            logs = alertLogRepository.findTop100ByOrderByCreatedAtDesc();
        }
        return logs.stream().map(this::toAlertDto).toList();
    }

    @Scheduled(fixedDelay = 60000)
    @Transactional
    public void scheduledAbsenceMonitor() {
        SmartAttendanceConfig cfg = getOrCreateConfig();
        if (!cfg.isEnabled()) return;

        ZoneId zone = safeZone(cfg.getTimezone());
        LocalDate today = LocalDate.now(zone);
        LocalTime now = LocalTime.now(zone);
        String dayName = today.getDayOfWeek().name();

        List<CollegeClass> classes = classRepository.findAll();
        for (CollegeClass cls : classes) {
            List<TimeTableEntry> entries = getEntriesForDay(cls.getId(), dayName);
            for (TimeTableEntry entry : entries) {
                if (entry.isBreak()) continue;
                LocalTime[] bounds = parseTimeSlot(entry.getTimeSlot());
                if (bounds == null) continue;
                LocalTime triggerAt = bounds[0].plusMinutes(cfg.getGraceMinutesAfterStart());
                LocalTime windowEnd = bounds[1].plusMinutes(30);
                if (!now.isBefore(triggerAt) && !now.isAfter(windowEnd)) {
                    evaluateSlotInternal(cls, today, entry.getSlotIndex(), cfg, false);
                }
            }
        }
    }

    private SmartAttendanceDto.EvaluateResponse evaluateSlotInternal(
            CollegeClass cls,
            LocalDate date,
            int slotIndex,
            SmartAttendanceConfig cfg,
            boolean forceResend
    ) {
        List<TimeTableEntry> dayEntries = getEntriesForDay(cls.getId(), date.getDayOfWeek().name());
        TimeTableEntry slotEntry = dayEntries.stream()
                .filter(e -> e.getSlotIndex() == slotIndex)
                .findFirst()
                .orElse(null);

        if (slotEntry != null && slotEntry.isBreak()) {
            throw ApiException.badRequest("Slot " + slotIndex + " is a lunch/break period.");
        }

        String timeSlot = slotEntry != null ? slotEntry.getTimeSlot() : "Slot " + slotIndex;
        String subjectCode = slotEntry != null ? slotEntry.getSubjectCode() : null;
        String subjectName = slotEntry != null && slotEntry.getSubjectName() != null
                ? slotEntry.getSubjectName()
                : "Scheduled Lecture";

        List<Student> students = studentRepository.findByCollegeClass_IdAndActiveTrueOrderByEnrollmentNoAsc(cls.getId());
        Set<String> detectedIds = detectionRepository
                .findByCollegeClass_IdAndDateAndSlotIndex(cls.getId(), date, slotIndex)
                .stream()
                .map(d -> d.getStudent().getId())
                .collect(Collectors.toSet());

        Subject resolvedSubject = resolveSubject(subjectCode);
        int absentCount = 0;
        int noticesCreated = 0;
        List<ParentAlertLog> triggeredAlerts = new ArrayList<>();

        for (Student student : students) {
            if (detectedIds.contains(student.getId())) {
                continue;
            }
            absentCount++;

            if (cfg.isAutoMarkAbsent() && resolvedSubject != null) {
                Optional<AttendanceRecord> existing = attendanceRepository
                        .findByStudent_IdAndSubject_IdAndDate(student.getId(), resolvedSubject.getId(), date);
                if (existing.isEmpty()) {
                    upsertAttendance(student, resolvedSubject, cls, date, AttendanceStatus.ABSENT);
                }
            }

            AlertChannel channel = student.getParentAlertChannel() != null
                    ? student.getParentAlertChannel()
                    : cfg.getDefaultAlertChannel();

            boolean hadPriorAlert = alertLogRepository.existsByStudent_IdAndDateAndSlotIndexAndChannel(
                    student.getId(), date, slotIndex, "SMS")
                    || alertLogRepository.existsByStudent_IdAndDateAndSlotIndexAndChannel(
                    student.getId(), date, slotIndex, "CALL");

            List<ParentAlertLog> created = notificationService.sendAbsenceAlerts(
                    student, cls, date, slotIndex, timeSlot, subjectCode, subjectName, channel, forceResend
            );
            triggeredAlerts.addAll(created);

            if (cfg.isAutoCreateNotice() && (!hadPriorAlert || forceResend)) {
                String noticeTitle = "AI Camera Absence Alert · " + subjectName + " (" + date + ")";
                String noticeBody = "Smart AI Camera did not detect " + student.getName()
                        + " (" + student.getEnrollmentNo() + ") during " + subjectName
                        + (subjectCode != null ? " [" + subjectCode + "]" : "")
                        + " at " + timeSlot + " on " + date + ". "
                        + (created.isEmpty()
                        ? "Please ensure attendance regularization if present."
                        : "Parent notification (" + created.stream().map(ParentAlertLog::getChannel).distinct().collect(Collectors.joining("/")) + ") has been dispatched.");
                noticeRepository.save(Notice.builder()
                        .id(IdUtil.uid("not"))
                        .title(noticeTitle.length() > 200 ? noticeTitle.substring(0, 200) : noticeTitle)
                        .content(noticeBody)
                        .targetType(NoticeTargetType.STUDENT)
                        .targetClass(cls)
                        .targetStudent(student)
                        .priority("HIGH")
                        .postedById("system_ai")
                        .postedByName("Attendify AI Camera")
                        .postedByRole(Role.ADMIN)
                        .createdAt(Instant.now())
                        .build());
                noticesCreated++;
            }
        }

        return SmartAttendanceDto.EvaluateResponse.builder()
                .classId(cls.getId())
                .date(date.toString())
                .slotIndex(slotIndex)
                .subjectName(subjectName)
                .totalStudents(students.size())
                .detectedCount(detectedIds.size())
                .absentCount(absentCount)
                .noticesCreated(noticesCreated)
                .alertsTriggered(triggeredAlerts.size())
                .alerts(triggeredAlerts.stream().map(this::toAlertDto).toList())
                .build();
    }

    private void upsertAttendance(
            Student student,
            Subject subject,
            CollegeClass cls,
            LocalDate date,
            AttendanceStatus status
    ) {
        Instant now = Instant.now();
        AttendanceRecord record = attendanceRepository
                .findByStudent_IdAndSubject_IdAndDate(student.getId(), subject.getId(), date)
                .orElseGet(() -> AttendanceRecord.builder()
                        .id(IdUtil.uid("att"))
                        .student(student)
                        .subject(subject)
                        .teacher(subject.getTeacher())
                        .collegeClass(cls)
                        .date(date)
                        .createdAt(now)
                        .build());
        record.setStatus(status);
        record.setUpdatedAt(now);
        attendanceRepository.save(record);
    }

    private Subject resolveSubject(String subjectCode) {
        if (subjectCode == null || subjectCode.isBlank()) return null;
        String firstCode = subjectCode.split("/")[0].trim().replaceAll("\\s+", "");
        return subjectRepository.findAll().stream()
                .filter(s -> s.getCode() != null && s.getCode().replaceAll("\\s+", "").equalsIgnoreCase(firstCode))
                .findFirst()
                .orElse(null);
    }

    private List<TimeTableEntry> getEntriesForDay(String classId, String dayName) {
        return timeTableRepository.findByCollegeClass_IdOrderByDayOfWeekAscSlotIndexAsc(classId).stream()
                .filter(e -> e.getDayOfWeek() != null && e.getDayOfWeek().equalsIgnoreCase(dayName))
                .sorted(Comparator.comparingInt(TimeTableEntry::getSlotIndex))
                .toList();
    }

    private int resolveCurrentOrNearestSlot(List<TimeTableEntry> dayEntries, LocalTime now) {
        for (TimeTableEntry e : dayEntries) {
            if (e.isBreak()) continue;
            LocalTime[] bounds = parseTimeSlot(e.getTimeSlot());
            if (bounds != null && !now.isBefore(bounds[0]) && !now.isAfter(bounds[1])) {
                return e.getSlotIndex();
            }
        }
        return dayEntries.stream()
                .filter(e -> !e.isBreak())
                .mapToInt(TimeTableEntry::getSlotIndex)
                .findFirst()
                .orElse(1);
    }

    private LocalTime[] parseTimeSlot(String timeSlot) {
        if (timeSlot == null || !timeSlot.contains("-")) return null;
        try {
            String[] parts = timeSlot.trim().split("-");
            if (parts.length != 2) return null;
            return new LocalTime[]{LocalTime.parse(parts[0].trim()), LocalTime.parse(parts[1].trim())};
        } catch (Exception e) {
            return null;
        }
    }

    private SmartAttendanceConfig getOrCreateConfig() {
        return configRepository.findById(DEFAULT_CONFIG_ID).orElseGet(() ->
                configRepository.save(SmartAttendanceConfig.builder()
                        .id(DEFAULT_CONFIG_ID)
                        .enabled(true)
                        .graceMinutesAfterStart(15)
                        .defaultAlertChannel(AlertChannel.BOTH)
                        .autoMarkAbsent(true)
                        .autoCreateNotice(true)
                        .timezone("Asia/Kolkata")
                        .updatedAt(Instant.now())
                        .build()));
    }

    private CollegeClass resolveClass(String requestedClassId) {
        if (requestedClassId != null && !requestedClassId.isBlank()) {
            return classRepository.findById(requestedClassId)
                    .orElseThrow(() -> ApiException.notFound("Class not found: " + requestedClassId));
        }
        return classRepository.findById("c_aiml_e")
                .orElseGet(() -> classRepository.findAll().stream().findFirst()
                        .orElseThrow(() -> ApiException.notFound("No classes found.")));
    }

    private LocalDate parseDateOrToday(String dateStr, ZoneId zone) {
        if (dateStr == null || dateStr.isBlank()) return LocalDate.now(zone);
        try {
            return LocalDate.parse(dateStr.trim());
        } catch (Exception e) {
            throw ApiException.badRequest("Invalid date format (expected yyyy-MM-dd): " + dateStr);
        }
    }

    private ZoneId safeZone(String timezone) {
        try {
            return ZoneId.of(timezone != null && !timezone.isBlank() ? timezone : "Asia/Kolkata");
        } catch (Exception e) {
            return ZoneId.of("Asia/Kolkata");
        }
    }

    private void requireAdminOrTeacher() {
        UserPrincipal p = authService.currentPrincipal();
        if (p.getRole() != Role.ADMIN && p.getRole() != Role.TEACHER) {
            throw ApiException.forbidden("Only admins or teachers can perform this action.");
        }
    }

    private SmartAttendanceDto.ConfigDto toConfigDto(SmartAttendanceConfig cfg) {
        return SmartAttendanceDto.ConfigDto.builder()
                .id(cfg.getId())
                .enabled(cfg.isEnabled())
                .graceMinutesAfterStart(cfg.getGraceMinutesAfterStart())
                .defaultAlertChannel(cfg.getDefaultAlertChannel())
                .autoMarkAbsent(cfg.isAutoMarkAbsent())
                .autoCreateNotice(cfg.isAutoCreateNotice())
                .timezone(cfg.getTimezone())
                .twilioConfigured(notificationService.isTwilioConfigured())
                .updatedAt(cfg.getUpdatedAt())
                .build();
    }

    private SmartAttendanceDto.StudentFaceDto toStudentFaceDto(Student s) {
        List<Double> descriptor = null;
        if (s.getFaceDescriptorJson() != null && !s.getFaceDescriptorJson().isBlank()) {
            try {
                descriptor = objectMapper.readValue(s.getFaceDescriptorJson(), new TypeReference<>() {});
            } catch (Exception ignored) {
            }
        }
        return SmartAttendanceDto.StudentFaceDto.builder()
                .studentId(s.getId())
                .enrollmentNo(s.getEnrollmentNo())
                .name(s.getName())
                .parentName(s.getParentName())
                .parentPhone(s.getParentPhone())
                .parentAlertChannel(s.getParentAlertChannel() != null ? s.getParentAlertChannel() : AlertChannel.BOTH)
                .faceEnrolled(descriptor != null && !descriptor.isEmpty())
                .faceRegisteredAt(s.getFaceRegisteredAt())
                .descriptor(descriptor)
                .build();
    }

    private SmartAttendanceDto.DetectionLogDto toDetectionDto(CameraDetectionLog d) {
        return SmartAttendanceDto.DetectionLogDto.builder()
                .id(d.getId())
                .studentId(d.getStudent().getId())
                .enrollmentNo(d.getStudent().getEnrollmentNo())
                .studentName(d.getStudent().getName())
                .classId(d.getCollegeClass().getId())
                .date(d.getDate().toString())
                .slotIndex(d.getSlotIndex())
                .timeSlot(d.getTimeSlot())
                .subjectCode(d.getSubjectCode())
                .confidence(d.getConfidence())
                .detectedAt(d.getDetectedAt())
                .build();
    }

    private SmartAttendanceDto.ParentAlertDto toAlertDto(ParentAlertLog a) {
        return SmartAttendanceDto.ParentAlertDto.builder()
                .id(a.getId())
                .studentId(a.getStudent().getId())
                .enrollmentNo(a.getStudent().getEnrollmentNo())
                .studentName(a.getStudent().getName())
                .parentName(a.getStudent().getParentName())
                .classId(a.getCollegeClass().getId())
                .className(a.getCollegeClass().getName())
                .date(a.getDate().toString())
                .slotIndex(a.getSlotIndex())
                .timeSlot(a.getTimeSlot())
                .subjectCode(a.getSubjectCode())
                .subjectName(a.getSubjectName())
                .channel(a.getChannel())
                .recipientPhone(a.getRecipientPhone())
                .message(a.getMessage())
                .status(a.getStatus())
                .providerSid(a.getProviderSid())
                .errorMessage(a.getErrorMessage())
                .createdAt(a.getCreatedAt())
                .build();
    }
}
