package com.pomu.kiroku.staff;

public record MeResponse(
        String loginId,
        String name,
        StaffRole role) {
}