package com.pomu.kiroku.schedule;

public enum EventType {
    HOSPITAL_VISIT("通院・受診"),
    MEETING("面談・会議"),
    OUTING("行事・外出"),
    HOSPITALIZATION("入院"),
    VISITOR_OTHER("来客・その他");

    private final String label;

    EventType(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}