package com.personal.pgf.support;

import jakarta.annotation.Priority;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Alternative;
import jakarta.enterprise.inject.Produces;
import jakarta.inject.Singleton;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;

/** Every @QuarkusTest runs on 15 March 2027 in Ho Chi Minh City. */
@ApplicationScoped
public class FixedClockProducer {

    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    public static final LocalDate TODAY = LocalDate.of(2027, 3, 15);

    public static Clock clock() {
        return Clock.fixed(TODAY.atTime(10, 0).atZone(ZONE).toInstant(), ZONE);
    }

    @Produces
    @Singleton
    @Alternative
    @Priority(1)
    Clock fixedClock() {
        return clock();
    }
}
