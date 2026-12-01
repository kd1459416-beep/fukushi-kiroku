package com.pomu.kiroku.record;

public enum HistoryAction {
    CREATED("作成"),
    UPDATED("修正"),
    CANCELLED("取り消し");

    private final String label;

    HistoryAction(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}