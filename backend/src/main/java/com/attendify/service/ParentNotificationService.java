package com.attendify.service;

import com.attendify.entity.CollegeClass;
import com.attendify.entity.ParentAlertLog;
import com.attendify.entity.Student;
import com.attendify.enums.AlertChannel;
import com.attendify.repository.ParentAlertLogRepository;
import com.attendify.util.IdUtil;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class ParentNotificationService {

    private final ParentAlertLogRepository alertLogRepository;
    private final ObjectMapper objectMapper;

    @Value("${attendify.twilio.account-sid:}")
    private String twilioAccountSid;

    @Value("${attendify.twilio.auth-token:}")
    private String twilioAuthToken;

    @Value("${attendify.twilio.from-number:}")
    private String twilioFromNumber;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public boolean isTwilioConfigured() {
        return twilioAccountSid != null && !twilioAccountSid.isBlank()
                && twilioAuthToken != null && !twilioAuthToken.isBlank()
                && twilioFromNumber != null && !twilioFromNumber.isBlank();
    }

    @Transactional
    public List<ParentAlertLog> sendAbsenceAlerts(
            Student student,
            CollegeClass cls,
            LocalDate date,
            int slotIndex,
            String timeSlot,
            String subjectCode,
            String subjectName,
            AlertChannel effectiveChannel,
            boolean forceResend
    ) {
        List<ParentAlertLog> created = new ArrayList<>();
        if (effectiveChannel == null || effectiveChannel == AlertChannel.NONE) {
            return created;
        }

        String recipientPhone = student.getParentPhone();
        if (recipientPhone == null || recipientPhone.isBlank()) {
            recipientPhone = student.getPhone();
        }
        if (recipientPhone == null || recipientPhone.isBlank()) {
            log.warn("No parent or student phone available for student {} ({})", student.getName(), student.getId());
            return created;
        }

        String parentGreeting = (student.getParentName() != null && !student.getParentName().isBlank())
                ? "Dear " + student.getParentName() + ", "
                : "Dear Parent, ";
        String subjectLabel = (subjectName != null && !subjectName.isBlank())
                ? subjectName + (subjectCode != null && !subjectCode.isBlank() ? " (" + subjectCode + ")" : "")
                : (subjectCode != null && !subjectCode.isBlank() ? subjectCode : "Scheduled Class");

        String message = parentGreeting
                + "Attendify AI Camera did not detect your ward " + student.getName()
                + " (" + student.getEnrollmentNo() + ") in " + cls.getName()
                + " for " + subjectLabel + " at " + timeSlot + " on " + date + ". "
                + "Please contact the class coordinator if this is unexpected.";

        List<String> channels = new ArrayList<>();
        if (effectiveChannel == AlertChannel.SMS || effectiveChannel == AlertChannel.BOTH) {
            channels.add("SMS");
        }
        if (effectiveChannel == AlertChannel.CALL || effectiveChannel == AlertChannel.BOTH) {
            channels.add("CALL");
        }

        for (String channel : channels) {
            if (!forceResend && alertLogRepository.existsByStudent_IdAndDateAndSlotIndexAndChannel(
                    student.getId(), date, slotIndex, channel)) {
                continue;
            }
            ParentAlertLog entry = dispatchChannel(
                    student, cls, date, slotIndex, timeSlot, subjectCode, subjectName,
                    channel, recipientPhone.trim(), message
            );
            created.add(alertLogRepository.save(entry));
        }
        return created;
    }

    private ParentAlertLog dispatchChannel(
            Student student,
            CollegeClass cls,
            LocalDate date,
            int slotIndex,
            String timeSlot,
            String subjectCode,
            String subjectName,
            String channel,
            String recipientPhone,
            String message
    ) {
        String status = "SIMULATED";
        String providerSid = null;
        String errorMessage = null;

        if (isTwilioConfigured()) {
            try {
                if ("SMS".equals(channel)) {
                    providerSid = sendTwilioSms(recipientPhone, message);
                } else {
                    providerSid = makeTwilioCall(recipientPhone, message);
                }
                status = "SENT";
            } catch (Exception ex) {
                status = "FAILED";
                errorMessage = ex.getMessage();
                log.error("Twilio {} alert failed for {}: {}", channel, recipientPhone, ex.getMessage());
            }
        } else {
            log.info("[SIMULATED {}] To: {} | Student: {} | Msg: {}", channel, recipientPhone, student.getName(), message);
        }

        return ParentAlertLog.builder()
                .id(IdUtil.uid("pal"))
                .student(student)
                .collegeClass(cls)
                .date(date)
                .slotIndex(slotIndex)
                .timeSlot(timeSlot)
                .subjectCode(subjectCode)
                .subjectName(subjectName)
                .channel(channel)
                .recipientPhone(recipientPhone)
                .message(message)
                .status(status)
                .providerSid(providerSid)
                .errorMessage(errorMessage)
                .createdAt(Instant.now())
                .build();
    }

    private String sendTwilioSms(String toPhone, String message) throws Exception {
        String url = "https://api.twilio.com/2010-04-01/Accounts/" + twilioAccountSid.trim() + "/Messages.json";
        String form = encodeForm(Map.of(
                "To", normalizePhone(toPhone),
                "From", twilioFromNumber.trim(),
                "Body", message
        ));
        return postTwilioForm(url, form);
    }

    private String makeTwilioCall(String toPhone, String spokenMessage) throws Exception {
        String url = "https://api.twilio.com/2010-04-01/Accounts/" + twilioAccountSid.trim() + "/Calls.json";
        String escaped = spokenMessage
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;");
        String twiml = "<Response><Say voice=\"alice\">" + escaped + "</Say></Response>";
        String form = encodeForm(Map.of(
                "To", normalizePhone(toPhone),
                "From", twilioFromNumber.trim(),
                "Twiml", twiml
        ));
        return postTwilioForm(url, form);
    }

    private String postTwilioForm(String url, String formBody) throws Exception {
        String auth = Base64.getEncoder().encodeToString(
                (twilioAccountSid.trim() + ":" + twilioAuthToken.trim()).getBytes(StandardCharsets.UTF_8)
        );
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Basic " + auth)
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(formBody))
                .build();

        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw new IllegalStateException("Twilio HTTP " + resp.statusCode() + ": " + resp.body());
        }
        JsonNode json = objectMapper.readTree(resp.body());
        return json.has("sid") ? json.get("sid").asText() : null;
    }

    private String encodeForm(Map<String, String> params) {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> entry : params.entrySet()) {
            if (!sb.isEmpty()) sb.append('&');
            sb.append(URLEncoder.encode(entry.getKey(), StandardCharsets.UTF_8));
            sb.append('=');
            sb.append(URLEncoder.encode(entry.getValue(), StandardCharsets.UTF_8));
        }
        return sb.toString();
    }

    private String normalizePhone(String phone) {
        String cleaned = phone.replaceAll("[\\s()-]", "");
        if (!cleaned.startsWith("+") && cleaned.length() == 10) {
            return "+91" + cleaned;
        }
        return cleaned;
    }
}
