package com.pomu.kiroku.handover;

import java.time.LocalTime;
import java.util.UUID;

public record HandoverItem(
        UUID recordId,
        String room,
        String residentName,
        LocalTime recordTime,
        String categoryLabel,
        String content,
        String createdBy,
        String updatedBy) {
}