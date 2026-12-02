package com.pomu.kiroku.schedule;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

public record ScheduleEventRequest(
        LocalDate startDate,
        LocalDate endDate,
        LocalTime startTime,
        EventType type,
        String title,
        UUID residentId,
        String note,
        UUID sourceRecordId) {
}