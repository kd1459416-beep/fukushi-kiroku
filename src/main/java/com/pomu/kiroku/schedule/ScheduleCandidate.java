package com.pomu.kiroku.schedule;

import java.time.LocalDate;
import java.time.LocalTime;

public record ScheduleCandidate(
        LocalDate date,
        LocalTime time,
        String excerpt,
        EventType type) {
}