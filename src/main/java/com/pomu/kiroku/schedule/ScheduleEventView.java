package com.pomu.kiroku.schedule;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

public record ScheduleEventView(
        UUID id,
        LocalDate startDate,
        LocalDate endDate,
        LocalTime startTime,
        EventType type,
        String typeLabel,
        String title,
        UUID residentId,
        String residentLabel,
        String note,
        String createdBy,
        String updatedBy) {
}