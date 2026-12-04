package com.studymind.config;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import org.springframework.stereotype.Component;

/** "Today" in the student's time zone (app.zone). */
@Component
public class Clock {
    private final AppProperties props;

    public Clock(AppProperties props) {
        this.props = props;
    }

    public LocalDate today() {
        return LocalDate.now(props.zoneId());
    }

    public LocalTime now() {
        return LocalTime.now(props.zoneId());
    }

    public Instant instant() {
        return Instant.now();
    }
}
