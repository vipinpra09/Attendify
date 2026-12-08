package com.attendify.controller;

import com.attendify.dto.TimeTableDto;
import com.attendify.service.TimeTableService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/timetable")
@RequiredArgsConstructor
public class TimeTableController {

    private final TimeTableService timeTableService;

    @GetMapping
    public TimeTableDto.ResponseDto getTimeTable(@RequestParam(required = false) String classId) {
        return timeTableService.getTimeTable(classId);
    }

    @GetMapping("/export")
    public ResponseEntity<byte[]> exportTimeTableCsv(@RequestParam(required = false) String classId) {
        String csv = timeTableService.exportToCsv(classId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"timetable.csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/{classId}")
    public TimeTableDto.ResponseDto getTimeTableByPath(@PathVariable String classId) {
        return timeTableService.getTimeTable(classId);
    }

    @PostMapping(value = "/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public TimeTableDto.ImportResponse importTimeTableCsv(
            @RequestParam(required = false) String classId,
            @RequestParam("file") MultipartFile file) {
        return timeTableService.importFromCsv(classId, file);
    }
}
