package com.pomu.kiroku.record;

public record RecordCancelRequest(
        Long version,
        String cancelledBy,
        String reason) {
}