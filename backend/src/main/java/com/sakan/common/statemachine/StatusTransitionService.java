package com.sakan.common.statemachine;

import java.time.Clock;
import java.time.Instant;
import java.util.Objects;
import java.util.function.Consumer;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

import com.sakan.common.event.StatusChangedEvent;

/** Shared validation and event publication for status changes across feature modules. */
@Component
public class StatusTransitionService {
    private final ApplicationEventPublisher events;
    private final Clock clock;

    @Autowired
    public StatusTransitionService(ApplicationEventPublisher events, Clock clock) {
        this.events = Objects.requireNonNull(events);
        this.clock = Objects.requireNonNull(clock);
    }

    public StatusTransitionService(ApplicationEventPublisher events) {
        this(events, Clock.systemUTC());
    }

    public <S extends Enum<S>> void transition(
            String entityType,
            Object entityId,
            S previous,
            S target,
            String actor,
            StatusTransitions<S> transitions,
            Consumer<S> applyStatus) {
        transitionAt(entityType, entityId, previous, target, actor, transitions, Instant.now(clock), applyStatus);
    }

    /** Transition and publish using a caller-supplied timestamp, typically from the shared Clock. */
    public <S extends Enum<S>> void transitionAt(
            String entityType,
            Object entityId,
            S previous,
            S target,
            String actor,
            StatusTransitions<S> transitions,
            Instant occurredAt,
            Consumer<S> applyStatus) {
        Objects.requireNonNull(transitions, "transitions must not be null").assertAllowed(previous, target);
        Objects.requireNonNull(applyStatus, "applyStatus must not be null").accept(target);
        publish(entityType, entityId, previous, target, actor, occurredAt);
    }

    /** Publish the first status once a newly created entity has been persisted and has an identifier. */
    public <S extends Enum<S>> void publishInitialStatus(String entityType, Object entityId, S target, String actor) {
        Objects.requireNonNull(target, "target status must not be null");
        publish(entityType, entityId, null, target, actor, Instant.now(clock));
    }

    private void publish(String entityType, Object entityId, Enum<?> previous, Enum<?> target, String actor,
                         Instant occurredAt) {
        Objects.requireNonNull(entityType, "entityType must not be null");
        Objects.requireNonNull(entityId, "entityId must not be null");
        events.publishEvent(new StatusChangedEvent(
                entityType,
                entityId.toString(),
                previous == null ? null : previous.name(),
                target.name(),
                actor == null || actor.isBlank() ? "system" : actor,
                Objects.requireNonNull(occurredAt, "occurredAt must not be null")));
    }
}
