package com.pomu.kiroku.record;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public record RecordBulkCreateRequest(
        List<UUID> residentIds,
        LocalDate recordDate,
        LocalTime recordTime,
        RecordCategory category,
        String content,
        boolean important) {
}