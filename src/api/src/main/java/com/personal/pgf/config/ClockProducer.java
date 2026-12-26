package com.personal.pgf.config;

import io.quarkus.arc.DefaultBean;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Produces;
import jakarta.inject.Singleton;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.time.Clock;
import java.time.ZoneId;

@ApplicationScoped
public class ClockProducer {

    /** System clock in the configured zone ({@code app.zone}); tests replace it with a fixed clock. */
    @Produces
    @Singleton
    @DefaultBean
    Clock clock(@ConfigProperty(name = "app.zone") ZoneId zone) {
        return Clock.system(zone);
    }
}
