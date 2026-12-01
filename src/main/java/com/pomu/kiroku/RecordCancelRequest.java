package com.pomu.kiroku;

public record RecordCancelRequest(
        Long version,
        String cancelledBy,
        String reason) {
}