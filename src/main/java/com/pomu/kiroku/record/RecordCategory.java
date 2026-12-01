package com.pomu.kiroku.record;

public enum RecordCategory {
    DAYTIME_ACTIVITY("日中活動"),
    MEAL("食事"),
    BATH("入浴"),
    EXCRETION("排泄"),
    HEALTH("体調・バイタル"),
    MEDICATION("服薬"),
    NIGHT("夜間の様子"),
    CONTACT("家族・外部との連絡"),
    OTHER("その他");

    private final String label;

    RecordCategory(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}