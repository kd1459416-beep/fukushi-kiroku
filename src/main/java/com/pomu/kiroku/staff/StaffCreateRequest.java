package com.pomu.kiroku.staff;

public record StaffCreateRequest(
        String loginId,
        String name,
        String password,
        StaffRole role) {
}