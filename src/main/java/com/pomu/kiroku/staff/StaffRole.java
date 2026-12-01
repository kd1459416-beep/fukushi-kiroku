package com.pomu.kiroku.staff;

public enum StaffRole {
    ADMIN("管理者"),
    STAFF("職員");

    private final String label;

    StaffRole(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}