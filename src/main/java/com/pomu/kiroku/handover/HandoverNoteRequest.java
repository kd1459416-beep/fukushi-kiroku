package com.pomu.kiroku.handover;

import java.time.LocalDate;

public record HandoverNoteRequest(
        LocalDate noteDate,
        String content,
        String createdBy) {
}