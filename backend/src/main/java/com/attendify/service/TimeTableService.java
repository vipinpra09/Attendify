package com.attendify.service;

import com.attendify.dto.TimeTableDto;
import com.attendify.entity.CollegeClass;
import com.attendify.entity.Student;
import com.attendify.entity.TimeTableEntry;
import com.attendify.enums.Role;
import com.attendify.exception.ApiException;
import com.attendify.repository.CollegeClassRepository;
import com.attendify.repository.StudentRepository;
import com.attendify.repository.TimeTableRepository;
import com.attendify.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class TimeTableService {

    private final TimeTableRepository timeTableRepository;
    private final CollegeClassRepository classRepository;
    private final StudentRepository studentRepository;
    private final AuthService authService;

    public static final List<TimeTableDto.DirectoryItemDto> DIRECTORY = List.of(
            new TimeTableDto.DirectoryItemDto(1, "Theory", "MATH IV", "BAS 303", "200432", "PRIYANKA KUMARI", "ASH"),
            new TimeTableDto.DirectoryItemDto(2, "Theory", "CYBER SECURITY", "BCC 301", "200914", "NEHA TOMAR", "CSE-AIML"),
            new TimeTableDto.DirectoryItemDto(3, "Theory", "DATA STRUCTURE", "BCS 301", "200876", "ARPITA SINGH", "CSE-AIML"),
            new TimeTableDto.DirectoryItemDto(4, "Theory", "COA", "BCS 302", "201147", "SHIVAM CHAUDHARY", "ECE"),
            new TimeTableDto.DirectoryItemDto(5, "Theory", "DSTL", "BCS 303", "200087", "NEERAJ KUMAR", "CSE-AIML"),
            new TimeTableDto.DirectoryItemDto(6, "Theory", "UHV", "BVE 301", "200045", "PRAVEEN GAUTAM", "ME"),
            new TimeTableDto.DirectoryItemDto(7, "Theory", "MM", "MM301", "200914", "NEHA TOMAR", "CSE-AIML"),
            new TimeTableDto.DirectoryItemDto(8, "Theory", "MM", "MM301", "201147", "SHIVAM CHAUDHARY", "ECE"),
            new TimeTableDto.DirectoryItemDto(9, "Theory", "WD", "WD301", "200885", "NITIN KUMAR SHARMA", "CSE-AIML"),
            new TimeTableDto.DirectoryItemDto(10, "Practical", "MINI PROJECT", "BCC 351", "200914", "NEHA TOMAR", "CSE-AIML"),
            new TimeTableDto.DirectoryItemDto(11, "Practical", "COA LAB", "BCS 352", "201147", "SHIVAM CHAUDHARY", "ECE"),
            new TimeTableDto.DirectoryItemDto(12, "Practical", "WD WORKSHOP", "BCS 353", "200885", "NITIN KUMAR SHARMA", "CSE-AIML"),
            new TimeTableDto.DirectoryItemDto(13, "Practical", "DS LAB", "BCS351", "200876", "ARPITA SINGH", "CSE-AIML"),
            new TimeTableDto.DirectoryItemDto(14, "Practical", "NASSCOM", "NASSCOM301", "200092", "VINISH KUMAR", "CSE-AIML")
    );

    @Transactional(readOnly = true)
    public TimeTableDto.ResponseDto getTimeTable(String requestedClassId) {
        UserPrincipal principal = authService.currentPrincipal();

        String classId = requestedClassId;
        String studentName = "VISHAL KUMAR YADAV (250153137)";
        String rollNo = "2500331530322";
        String regDate = "22-Jul-2026";

        if (principal.getRole() == Role.STUDENT) {
            String studentId = principal.getPersonId();
            if (studentId != null) {
                Student student = studentRepository.findById(studentId).orElse(null);
                if (student != null) {
                    studentName = student.getName() + " (" + student.getId() + ")";
                    rollNo = student.getEnrollmentNo();
                    if (student.getCollegeClass() != null) {
                        classId = student.getCollegeClass().getId();
                    }
                }
            }
        }

        // If classId is still null, pick AIML-E 3(G2) or first class in db
        if (classId == null || classId.isBlank()) {
            CollegeClass aimlClass = classRepository.findById("c_aiml_e")
                    .orElseGet(() -> classRepository.findAll().stream().findFirst().orElse(null));
            if (aimlClass != null) {
                classId = aimlClass.getId();
            }
        }

        CollegeClass cls = classId != null ? classRepository.findById(classId).orElse(null) : null;

        List<TimeTableEntry> entries = classId != null
                ? timeTableRepository.findByCollegeClass_IdOrderByDayOfWeekAscSlotIndexAsc(classId)
                : timeTableRepository.findAllByOrderByDayOfWeekAscSlotIndexAsc();

        // Fallback only when no specific classId was requested
        if (entries.isEmpty() && (requestedClassId == null || requestedClassId.isBlank())) {
            entries = timeTableRepository.findAllByOrderByDayOfWeekAscSlotIndexAsc();
        }

        List<TimeTableDto.EntryDto> entryDtos = entries.stream().map(e -> TimeTableDto.EntryDto.builder()
                .id(e.getId())
                .dayOfWeek(e.getDayOfWeek())
                .slotIndex(e.getSlotIndex())
                .timeSlot(e.getTimeSlot())
                .subjectCode(e.getSubjectCode())
                .subjectName(e.getSubjectName())
                .subjectType(e.getSubjectType())
                .teacherName(e.getTeacherName())
                .employeeCode(e.getEmployeeCode())
                .department(e.getDepartment())
                .groupType(e.getGroupType())
                .splitDisplay(e.getSplitDisplay())
                .isBreak(e.isBreak())
                .build()).toList();

        return TimeTableDto.ResponseDto.builder()
                .classId(cls != null ? cls.getId() : "c_aiml_e")
                .className(cls != null ? cls.getName() : "AIML-E 3(G2)")
                .branch(cls != null ? cls.getBranch() : "CSE-AIML")
                .semester(cls != null ? cls.getSemester() : 3)
                .section(cls != null ? cls.getSection() : "E")
                .studentName(studentName)
                .rollNo(rollNo)
                .registrationDate(regDate)
                .entries(entryDtos)
                .directory(DIRECTORY)
                .build();
    }

    @Transactional
    public TimeTableDto.ImportResponse importFromCsv(String requestedClassId, MultipartFile file) {
        UserPrincipal principal = authService.currentPrincipal();
        if (principal.getRole() != Role.ADMIN && principal.getRole() != Role.TEACHER) {
            throw ApiException.forbidden("Only admins or teachers can import timetables.");
        }
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Please select a non-empty CSV file.");
        }

        String csvContent;
        try {
            csvContent = new String(file.getBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to read uploaded CSV file.");
        }

        CollegeClass cls = resolveTargetClass(requestedClassId);
        int importedCount = importFromCsvContent(cls, csvContent);

        return TimeTableDto.ImportResponse.builder()
                .classId(cls.getId())
                .className(cls.getName())
                .importedCount(importedCount)
                .message("Imported " + importedCount + " timetable entries for " + cls.getName() + ".")
                .timetable(getTimeTable(cls.getId()))
                .build();
    }

    @Transactional
    public int importFromCsvContent(CollegeClass cls, String csvContent) {
        List<List<String>> rows = parseCsvRows(csvContent);
        if (rows.size() < 2) {
            throw ApiException.badRequest("CSV must include a header row and at least one data row.");
        }

        List<String> header = rows.get(0);
        boolean isStructured = header.stream()
                .map(h -> h.trim().toLowerCase(Locale.ROOT))
                .anyMatch(h -> h.equals("dayofweek") || h.equals("day_of_week"));

        List<TimeTableEntry> entries = isStructured
                ? parseStructuredCsv(cls, rows)
                : parseGridCsv(cls, rows);

        if (entries.isEmpty()) {
            throw ApiException.badRequest("No valid timetable entries were found in the CSV file.");
        }

        List<TimeTableEntry> existing = timeTableRepository.findByCollegeClass_IdOrderByDayOfWeekAscSlotIndexAsc(cls.getId());
        if (!existing.isEmpty()) {
            timeTableRepository.deleteAll(existing);
            timeTableRepository.flush();
        }
        timeTableRepository.saveAll(entries);
        return entries.size();
    }

    @Transactional(readOnly = true)
    public String exportToCsv(String requestedClassId) {
        TimeTableDto.ResponseDto timetable = getTimeTable(requestedClassId);
        List<String> daysOrder = List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY");
        List<String> defaultSlots = List.of(
                "09:10-10:00", "10:00-10:50", "10:50-11:40", "11:40-12:30",
                "12:30-13:30", "13:30-14:20", "14:20-15:10", "15:10-16:00", "16:00-16:50"
        );

        Map<Integer, String> slotTimes = new LinkedHashMap<>();
        for (int i = 1; i <= defaultSlots.size(); i++) {
            slotTimes.put(i, defaultSlots.get(i - 1));
        }
        Map<String, Map<Integer, TimeTableDto.EntryDto>> grid = new LinkedHashMap<>();
        for (String day : daysOrder) {
            grid.put(day, new HashMap<>());
        }
        for (TimeTableDto.EntryDto entry : timetable.getEntries()) {
            if (entry.getTimeSlot() != null && !entry.getTimeSlot().isBlank()) {
                slotTimes.put(entry.getSlotIndex(), entry.getTimeSlot());
            }
            String dayKey = entry.getDayOfWeek() != null ? entry.getDayOfWeek().toUpperCase(Locale.ROOT) : "";
            grid.computeIfAbsent(dayKey, k -> new HashMap<>()).put(entry.getSlotIndex(), entry);
        }

        List<Integer> slotIndices = slotTimes.keySet().stream().sorted().toList();
        StringBuilder sb = new StringBuilder();
        sb.append("Day/Time");
        for (int idx : slotIndices) {
            String headerLabel = String.format("Lect. No. : %02d %s", idx, slotTimes.get(idx));
            sb.append(',').append(escapeCsv(headerLabel));
        }
        sb.append('\n');

        for (Map.Entry<String, Map<Integer, TimeTableDto.EntryDto>> dayEntry : grid.entrySet()) {
            String dayName = capitalizeDay(dayEntry.getKey());
            sb.append(escapeCsv(dayName));
            Map<Integer, TimeTableDto.EntryDto> daySlots = dayEntry.getValue();
            for (int idx : slotIndices) {
                TimeTableDto.EntryDto cell = daySlots.get(idx);
                sb.append(',').append(escapeCsv(formatCellForExport(cell)));
            }
            sb.append('\n');
        }
        return sb.toString();
    }

    private CollegeClass resolveTargetClass(String requestedClassId) {
        if (requestedClassId != null && !requestedClassId.isBlank()) {
            return classRepository.findById(requestedClassId)
                    .orElseThrow(() -> ApiException.notFound("Class not found: " + requestedClassId));
        }
        return classRepository.findById("c_aiml_e")
                .orElseGet(() -> classRepository.findAll().stream().findFirst()
                        .orElseThrow(() -> ApiException.notFound("No classes found in database.")));
    }

    private List<TimeTableEntry> parseGridCsv(CollegeClass cls, List<List<String>> rows) {
        List<String> header = rows.get(0);
        if (header.size() < 2) {
            throw ApiException.badRequest("Grid CSV header must include Day/Time and at least one lecture column.");
        }

        Pattern slotNumPattern = Pattern.compile("(?:Lect\\.?\\s*No\\.?\\s*:?\\s*)?(\\d{1,2})", Pattern.CASE_INSENSITIVE);
        Pattern timePattern = Pattern.compile("(\\d{2}:\\d{2}\\s*-\\s*\\d{2}:\\d{2})");

        List<Integer> colSlotIndices = new ArrayList<>();
        List<String> colTimeSlots = new ArrayList<>();
        for (int c = 1; c < header.size(); c++) {
            String colHeader = header.get(c).trim();
            int slotIndex = c;
            String timeSlot = colHeader;

            Matcher timeMatcher = timePattern.matcher(colHeader);
            if (timeMatcher.find()) {
                timeSlot = timeMatcher.group(1).replaceAll("\\s+", "");
                String prefix = colHeader.substring(0, timeMatcher.start()).trim();
                Matcher slotMatcher = slotNumPattern.matcher(prefix);
                if (slotMatcher.find()) {
                    slotIndex = Integer.parseInt(slotMatcher.group(1));
                }
            } else {
                Matcher slotMatcher = slotNumPattern.matcher(colHeader);
                if (slotMatcher.find()) {
                    slotIndex = Integer.parseInt(slotMatcher.group(1));
                }
            }
            colSlotIndices.add(slotIndex);
            colTimeSlots.add(timeSlot);
        }

        List<TimeTableEntry> entries = new ArrayList<>();
        for (int r = 1; r < rows.size(); r++) {
            List<String> row = rows.get(r);
            if (row.isEmpty() || row.get(0).isBlank()) {
                continue;
            }
            String day = normalizeDay(row.get(0));
            if (day == null) {
                continue;
            }

            for (int c = 1; c < header.size(); c++) {
                int slotIndex = colSlotIndices.get(c - 1);
                String timeSlot = colTimeSlots.get(c - 1);
                String cell = c < row.size() ? row.get(c).trim() : "";

                if (cell.isEmpty()) {
                    if (slotIndex == 5 || "12:30-13:30".equals(timeSlot)) {
                        entries.add(buildBreakEntry(cls, day, slotIndex, timeSlot));
                    }
                    continue;
                }

                String upperCell = cell.toUpperCase(Locale.ROOT);
                if (upperCell.equals("LUNCH") || upperCell.equals("BREAK") || upperCell.equals("LUNCH BREAK")) {
                    entries.add(buildBreakEntry(cls, day, slotIndex, timeSlot));
                    continue;
                }

                entries.add(buildGridCellEntry(cls, day, slotIndex, timeSlot, cell));
            }
        }
        return entries;
    }

    private List<TimeTableEntry> parseStructuredCsv(CollegeClass cls, List<List<String>> rows) {
        List<String> header = rows.get(0);
        Map<String, Integer> colMap = new HashMap<>();
        for (int i = 0; i < header.size(); i++) {
            colMap.put(header.get(i).trim().toLowerCase(Locale.ROOT).replace("_", ""), i);
        }

        List<TimeTableEntry> entries = new ArrayList<>();
        for (int r = 1; r < rows.size(); r++) {
            List<String> row = rows.get(r);
            if (row.stream().allMatch(String::isBlank)) {
                continue;
            }
            String day = normalizeDay(getCol(row, colMap, "dayofweek"));
            String slotRaw = getCol(row, colMap, "slotindex");
            if (day == null || slotRaw.isBlank()) {
                continue;
            }
            int slotIndex;
            try {
                slotIndex = Integer.parseInt(slotRaw.trim());
            } catch (NumberFormatException ex) {
                throw ApiException.badRequest("Invalid slotIndex on row " + (r + 1) + ": " + slotRaw);
            }
            String timeSlot = getCol(row, colMap, "timeslot");
            String subjectCode = emptyToNull(getCol(row, colMap, "subjectcode"));
            String subjectName = emptyToNull(getCol(row, colMap, "subjectname"));
            String subjectType = emptyToNull(getCol(row, colMap, "subjecttype"));
            String teacherName = emptyToNull(getCol(row, colMap, "teachername"));
            String employeeCode = emptyToNull(getCol(row, colMap, "employeecode"));
            String department = emptyToNull(getCol(row, colMap, "department"));
            String groupType = emptyToNull(getCol(row, colMap, "grouptype"));
            String splitDisplay = emptyToNull(getCol(row, colMap, "splitdisplay"));
            boolean isBreak = Boolean.parseBoolean(getCol(row, colMap, "isbreak"));

            entries.add(TimeTableEntry.builder()
                    .id("tt_" + cls.getId() + "_" + day.toLowerCase(Locale.ROOT) + "_" + slotIndex)
                    .collegeClass(cls)
                    .dayOfWeek(day)
                    .slotIndex(slotIndex)
                    .timeSlot(timeSlot.isBlank() ? "Slot " + slotIndex : timeSlot)
                    .subjectCode(subjectCode)
                    .subjectName(isBreak && subjectName == null ? "LUNCH BREAK" : subjectName)
                    .subjectType(isBreak && subjectType == null ? "Break" : subjectType)
                    .teacherName(teacherName)
                    .employeeCode(employeeCode)
                    .department(department)
                    .groupType(groupType != null ? groupType : "ALL")
                    .splitDisplay(splitDisplay)
                    .isBreak(isBreak)
                    .build());
        }
        return entries;
    }

    private TimeTableEntry buildBreakEntry(CollegeClass cls, String day, int slotIndex, String timeSlot) {
        return TimeTableEntry.builder()
                .id("tt_" + cls.getId() + "_" + day.toLowerCase(Locale.ROOT) + "_" + slotIndex)
                .collegeClass(cls)
                .dayOfWeek(day)
                .slotIndex(slotIndex)
                .timeSlot(timeSlot)
                .subjectCode(null)
                .subjectName("LUNCH BREAK")
                .subjectType("Break")
                .teacherName(null)
                .employeeCode(null)
                .department(null)
                .groupType("ALL")
                .splitDisplay(null)
                .isBreak(true)
                .build();
    }

    private TimeTableEntry buildGridCellEntry(CollegeClass cls, String day, int slotIndex, String timeSlot, String cell) {
        String[] parts = cell.split("\\s*,\\s*");
        Pattern partPattern = Pattern.compile("^([A-Za-z0-9]+(?:\\s+[A-Za-z0-9]+)?)\\s*\\(([^)]+)\\)\\s*(.*)$");

        List<String> codes = new ArrayList<>();
        List<String> names = new ArrayList<>();
        List<String> types = new ArrayList<>();
        List<String> teachers = new ArrayList<>();
        List<String> empCodes = new ArrayList<>();
        List<String> depts = new ArrayList<>();
        List<String> groups = new ArrayList<>();

        for (String rawPart : parts) {
            String part = rawPart.trim();
            Matcher m = partPattern.matcher(part);
            if (m.matches()) {
                String code = m.group(1).trim();
                String group = m.group(2).trim();
                String teacherToken = m.group(3).trim();

                TimeTableDto.DirectoryItemDto dir = findDirectoryItem(code, teacherToken);
                codes.add(dir != null ? dir.getSubjectCode() : code);
                if (dir != null) {
                    names.add(parts.length > 1 && !"ALL".equalsIgnoreCase(group)
                            ? dir.getSubjectName() + " (" + group + ")"
                            : dir.getSubjectName());
                    types.add(dir.getSubjectType());
                    teachers.add(dir.getEmployeeName());
                    empCodes.add(dir.getEmployeeCode());
                    depts.add(dir.getDepartmentName());
                } else {
                    names.add(parts.length > 1 ? code + " (" + group + ")" : code);
                    types.add(code.toUpperCase(Locale.ROOT).contains("35") || code.toUpperCase(Locale.ROOT).startsWith("NASSCOM")
                            ? "Practical"
                            : "Theory");
                    if (!teacherToken.isBlank()) {
                        teachers.add(teacherToken);
                    }
                }
                groups.add(group);
            } else {
                names.add(part);
                types.add("Theory");
            }
        }

        boolean isSplit = parts.length > 1;
        String distinctSubjectName = names.stream().distinct().count() == 1
                ? names.get(0).replaceAll("\\s*\\([^)]+\\)$", "")
                : String.join(" / ", names);
        String distinctCode = codes.stream().distinct().collect(java.util.stream.Collectors.joining(" / "));
        String distinctType = types.contains("Practical") ? "Practical" : (types.isEmpty() ? "Theory" : types.get(0));
        String distinctDept = depts.stream().distinct().collect(java.util.stream.Collectors.joining(" / "));
        String groupType = isSplit ? "G1/G2" : (groups.isEmpty() ? "ALL" : groups.get(0));

        return TimeTableEntry.builder()
                .id("tt_" + cls.getId() + "_" + day.toLowerCase(Locale.ROOT) + "_" + slotIndex)
                .collegeClass(cls)
                .dayOfWeek(day)
                .slotIndex(slotIndex)
                .timeSlot(timeSlot)
                .subjectCode(distinctCode.isBlank() ? null : distinctCode)
                .subjectName(distinctSubjectName.isBlank() ? cell : distinctSubjectName)
                .subjectType(distinctType)
                .teacherName(teachers.isEmpty() ? null : String.join(" / ", teachers))
                .employeeCode(empCodes.isEmpty() ? null : String.join(" / ", empCodes))
                .department(distinctDept.isBlank() ? null : distinctDept)
                .groupType(groupType)
                .splitDisplay(isSplit ? cell : null)
                .isBreak(false)
                .build();
    }

    private TimeTableDto.DirectoryItemDto findDirectoryItem(String code, String teacherToken) {
        String normCode = normalizeCode(code);
        String normTeacher = teacherToken == null ? "" : teacherToken.trim().toUpperCase(Locale.ROOT);
        List<TimeTableDto.DirectoryItemDto> matches = DIRECTORY.stream()
                .filter(d -> normalizeCode(d.getSubjectCode()).equals(normCode))
                .toList();
        if (matches.isEmpty()) {
            return null;
        }
        if (!normTeacher.isEmpty()) {
            for (TimeTableDto.DirectoryItemDto item : matches) {
                String emp = item.getEmployeeName().toUpperCase(Locale.ROOT);
                if (emp.startsWith(normTeacher) || emp.contains(normTeacher)) {
                    return item;
                }
            }
        }
        return matches.get(0);
    }

    private String normalizeCode(String code) {
        return code == null ? "" : code.replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
    }

    private String normalizeDay(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String d = raw.trim().toUpperCase(Locale.ROOT);
        return switch (d) {
            case "MON", "MONDAY" -> "MONDAY";
            case "TUE", "TUES", "TUESDAY" -> "TUESDAY";
            case "WED", "WEDNESDAY" -> "WEDNESDAY";
            case "THU", "THUR", "THURS", "THURSDAY" -> "THURSDAY";
            case "FRI", "FRIDAY" -> "FRIDAY";
            case "SAT", "SATURDAY" -> "SATURDAY";
            default -> null;
        };
    }

    private String capitalizeDay(String day) {
        if (day == null || day.isBlank()) return "";
        String lower = day.toLowerCase(Locale.ROOT);
        return Character.toUpperCase(lower.charAt(0)) + lower.substring(1);
    }

    private String formatCellForExport(TimeTableDto.EntryDto cell) {
        if (cell == null || cell.isBreak()) {
            return "";
        }
        if (cell.getSplitDisplay() != null && !cell.getSplitDisplay().isBlank()) {
            return cell.getSplitDisplay();
        }
        String code = cell.getSubjectCode() != null ? cell.getSubjectCode() : cell.getSubjectName();
        String group = cell.getGroupType() != null && !cell.getGroupType().isBlank() ? cell.getGroupType() : "ALL";
        String teacherFirst = "";
        if (cell.getTeacherName() != null && !cell.getTeacherName().isBlank()) {
            teacherFirst = " " + cell.getTeacherName().trim().split("\\s+")[0];
        }
        return code + "(" + group + ")" + teacherFirst;
    }

    private String escapeCsv(String value) {
        if (value == null) return "";
        if (value.contains(",") || value.contains("\"") || value.contains("\n")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }

    private String getCol(List<String> row, Map<String, Integer> colMap, String key) {
        Integer idx = colMap.get(key);
        if (idx == null || idx < 0 || idx >= row.size()) return "";
        return row.get(idx).trim();
    }

    private String emptyToNull(String val) {
        return (val == null || val.isBlank()) ? null : val;
    }

    private List<List<String>> parseCsvRows(String content) {
        String clean = content.startsWith("\uFEFF") ? content.substring(1) : content;
        List<List<String>> rows = new ArrayList<>();
        List<String> currentRow = new ArrayList<>();
        StringBuilder field = new StringBuilder();
        boolean inQuotes = false;

        for (int i = 0; i < clean.length(); i++) {
            char ch = clean.charAt(i);
            if (inQuotes) {
                if (ch == '"') {
                    if (i + 1 < clean.length() && clean.charAt(i + 1) == '"') {
                        field.append('"');
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    field.append(ch);
                }
            } else {
                if (ch == '"') {
                    inQuotes = true;
                } else if (ch == ',') {
                    currentRow.add(field.toString());
                    field.setLength(0);
                } else if (ch == '\r') {
                    if (i + 1 < clean.length() && clean.charAt(i + 1) == '\n') {
                        i++;
                    }
                    currentRow.add(field.toString());
                    field.setLength(0);
                    rows.add(currentRow);
                    currentRow = new ArrayList<>();
                } else if (ch == '\n') {
                    currentRow.add(field.toString());
                    field.setLength(0);
                    rows.add(currentRow);
                    currentRow = new ArrayList<>();
                } else {
                    field.append(ch);
                }
            }
        }
        if (field.length() > 0 || !currentRow.isEmpty()) {
            currentRow.add(field.toString());
            rows.add(currentRow);
        }
        return rows;
    }
}
