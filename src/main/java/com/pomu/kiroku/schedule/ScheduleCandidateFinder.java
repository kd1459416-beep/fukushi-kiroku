package com.pomu.kiroku.schedule;

import com.pomu.kiroku.record.RecordCategory;
import java.text.Normalizer;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

@Component
public class ScheduleCandidateFinder {

    private static final Pattern DATE = Pattern.compile(
            "(\\d{1,2})月(\\d{1,2})日|(?<![\\d/])(\\d{1,2})/(\\d{1,2})(?![\\d/錠包])");
    private static final Pattern TIME = Pattern.compile(
            "\\s*(?:\\([^)]{1,3}\\)\\s*)?(\\d{1,2})(?::(\\d{2})|時(?:(\\d{1,2})分)?)");
    private static final int SEARCH_MONTHS = 6;
    private static final int MAX_EXCERPT_LENGTH = 40;

    public List<ScheduleCandidate> find(String content, LocalDate recordDate, RecordCategory category) {
        List<ScheduleCandidate> candidates = new ArrayList<>();
        if (content == null || content.isBlank() || recordDate == null) {
            return candidates;
        }
        String text = Normalizer.normalize(content, Normalizer.Form.NFKC);
        Matcher dateMatcher = DATE.matcher(text);
        while (dateMatcher.find()) {
            LocalDate date = toDate(dateMatcher, recordDate);
            if (date == null) {
                continue;
            }
            LocalTime time = findTime(text, dateMatcher.end());
            ScheduleCandidate candidate =
                    new ScheduleCandidate(date, time, excerpt(text, dateMatcher.start()), suggestType(category));
            int sameDay = indexOfDate(candidates, date);
            if (sameDay < 0) {
                candidates.add(candidate);
            } else if (candidates.get(sameDay).time() == null && time != null) {
                candidates.set(sameDay, candidate);
            }
        }
        return candidates;
    }

    private int indexOfDate(List<ScheduleCandidate> candidates, LocalDate date) {
        for (int index = 0; index < candidates.size(); index++) {
            if (candidates.get(index).date().equals(date)) {
                return index;
            }
        }
        return -1;
    }

    private LocalDate toDate(Matcher matcher, LocalDate recordDate) {
        boolean japaneseStyle = matcher.group(1) != null;
        int month = Integer.parseInt(japaneseStyle ? matcher.group(1) : matcher.group(3));
        int day = Integer.parseInt(japaneseStyle ? matcher.group(2) : matcher.group(4));
        LocalDate date;
        try {
            date = LocalDate.of(recordDate.getYear(), month, day);
        } catch (DateTimeException e) {
            return null;
        }
        if (date.isBefore(recordDate)) {
            date = date.plusYears(1);
        }
        if (!date.isAfter(recordDate) || date.isAfter(recordDate.plusMonths(SEARCH_MONTHS))) {
            return null;
        }
        return date;
    }

    private LocalTime findTime(String text, int from) {
        Matcher timeMatcher = TIME.matcher(text);
        timeMatcher.region(from, text.length());
        if (!timeMatcher.lookingAt()) {
            return null;
        }
        int hour = Integer.parseInt(timeMatcher.group(1));
        String minuteText = timeMatcher.group(2) != null ? timeMatcher.group(2) : timeMatcher.group(3);
        int minute = minuteText == null ? 0 : Integer.parseInt(minuteText);
        try {
            return LocalTime.of(hour, minute);
        } catch (DateTimeException e) {
            return null;
        }
    }

    private String excerpt(String text, int position) {
        int start = position;
        while (start > 0 && !isSentenceEnd(text.charAt(start - 1))) {
            start--;
        }
        int end = position;
        while (end < text.length() && !isSentenceEnd(text.charAt(end))) {
            end++;
        }
        String sentence = text.substring(start, end).strip();
        if (sentence.length() > MAX_EXCERPT_LENGTH) {
            return sentence.substring(0, MAX_EXCERPT_LENGTH) + "…";
        }
        return sentence;
    }

    private boolean isSentenceEnd(char character) {
        return character == '。' || character == '\n';
    }

    private EventType suggestType(RecordCategory category) {
        if (category == null) {
            return EventType.VISITOR_OTHER;
        }
        return switch (category) {
            case HEALTH, MEDICATION -> EventType.HOSPITAL_VISIT;
            case DAYTIME_ACTIVITY -> EventType.OUTING;
            default -> EventType.VISITOR_OTHER;
        };
    }
}