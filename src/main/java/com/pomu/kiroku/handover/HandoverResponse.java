package com.pomu.kiroku.handover;

import java.time.LocalDate;
import java.util.List;

public record HandoverResponse(
        LocalDate date,
        List<HandoverItem> items,
        List<HandoverNote> notes,
        List<HandoverHighlight> highlights) {
}