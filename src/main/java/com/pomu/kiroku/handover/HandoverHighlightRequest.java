package com.pomu.kiroku.handover;

import java.util.UUID;

public record HandoverHighlightRequest(
        HighlightTarget targetType,
        UUID targetId,
        String text,
        String createdBy) {
}