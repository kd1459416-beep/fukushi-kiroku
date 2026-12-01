package com.pomu.kiroku.resident;

public record ResidentRequest(
        String name,
        String nameKana,
        String room) {
}