package com.pomu.kiroku.staff;

import java.util.UUID;

public record StaffView(
        UUID id,
        String loginId,
        String name,
        StaffRole role,
        String roleLabel,
        boolean enabled) {

    public static StaffView from(Staff staff) {
        return new StaffView(
                staff.getId(),
                staff.getLoginId(),
                staff.getName(),
                staff.getRole(),
                staff.getRole().getLabel(),
                staff.isEnabled());
    }
}