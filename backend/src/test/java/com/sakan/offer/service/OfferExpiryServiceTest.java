package com.sakan.offer.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.sakan.common.domain.Currency;
import com.sakan.common.event.StatusChangedEvent;
import com.sakan.common.statemachine.StatusTransitionService;
import com.sakan.offer.domain.Offer;
import com.sakan.offer.domain.OfferStatus;
import com.sakan.offer.repository.OfferRepository;
import com.sakan.property.repository.PropertyRepository;
import com.sakan.support.tags.RegressionTest;
import com.sakan.support.tags.UnitTest;

@UnitTest
@RegressionTest
@ExtendWith(MockitoExtension.class)
class OfferExpiryServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-13T10:00:00Z");

    @Mock private OfferRepository offerRepository;
    @Mock private PropertyRepository propertyRepository;

    private final List<StatusChangedEvent> events = new ArrayList<>();
    private OfferService service;
    private List<Offer> offers;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);
        service = new OfferService(offerRepository, propertyRepository, Duration.ofDays(7),
                new StatusTransitionService(event -> events.add((StatusChangedEvent) event)), clock);
        offers = List.of(offer(1L, OfferStatus.PENDING, NOW),
                offer(2L, OfferStatus.COUNTERED, NOW.minusSeconds(1)));
        when(offerRepository.findExpiredOffersForUpdate(NOW)).thenAnswer(invocation ->
                offers.stream()
                        .filter(offer -> !offer.isArchived())
                        .filter(offer -> offer.getStatus() == OfferStatus.PENDING
                                || offer.getStatus() == OfferStatus.COUNTERED)
                        .filter(offer -> !offer.getExpiresAt().isAfter(invocation.getArgument(0)))
                        .toList());
    }

    @Test
    void expiresPendingAndCounteredOffersAtOrBeforeClockAndPublishesSystemEvents() {
        int expired = service.expireOffers();

        assertEquals(2, expired);
        assertEquals(List.of(OfferStatus.EXPIRED, OfferStatus.EXPIRED),
                offers.stream().map(Offer::getStatus).toList());
        assertEquals(2, events.size());
        assertEquals(Set.of("PENDING", "COUNTERED"),
                events.stream().map(StatusChangedEvent::previousStatus).collect(java.util.stream.Collectors.toSet()));
        assertEquals(NOW, events.getFirst().occurredAt());
        assertEquals("system", events.getFirst().actor());
        verify(offerRepository).saveAllAndFlush(argThat(saved -> ((List<?>) saved).size() == 2));
    }

    @Test
    void repeatedRunIsIdempotentAndDoesNotRepublishTransitions() {
        assertEquals(2, service.expireOffers());
        assertEquals(0, service.expireOffers());

        assertEquals(2, events.size());
        verify(offerRepository, times(2)).saveAllAndFlush(anyList());
    }

    private static Offer offer(Long id, OfferStatus status, Instant expiresAt) {
        Offer offer = new Offer(10L, 20L, new BigDecimal("125000.00"), Currency.EGP, null, expiresAt);
        offer.setStatus(status);
        try {
            var field = Offer.class.getDeclaredField("id");
            field.setAccessible(true);
            field.set(offer, id);
        } catch (ReflectiveOperationException exception) {
            throw new AssertionError(exception);
        }
        return offer;
    }
}
