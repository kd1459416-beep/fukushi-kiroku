package com.pomu.kiroku.record;

import java.time.LocalTime;

public record RecordUpdateRequest(
        Long version,
        LocalTime recordTime,
        RecordCategory category,
        String content,
        boolean important,
        String updatedBy,
        String reason) {
}