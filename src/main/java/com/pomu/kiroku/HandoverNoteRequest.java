package com.pomu.kiroku;

import java.time.LocalDate;

public record HandoverNoteRequest(
        LocalDate noteDate,
        String content,
        String createdBy) {
}