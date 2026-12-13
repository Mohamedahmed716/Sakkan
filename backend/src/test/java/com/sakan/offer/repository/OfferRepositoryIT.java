package com.sakan.offer.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashSet;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.common.domain.Currency;
import com.sakan.offer.domain.Offer;
import com.sakan.offer.domain.OfferStatus;
import com.sakan.property.domain.Property;
import com.sakan.property.domain.PropertyPurpose;
import com.sakan.property.domain.PropertyStatus;
import com.sakan.property.repository.PropertyRepository;
import com.sakan.user.domain.AuthProvider;
import com.sakan.user.domain.User;
import com.sakan.user.repository.UserRepository;
import com.sakan.support.AbstractIntegrationTest;
import com.sakan.support.tags.RegressionTest;

@Transactional
@RegressionTest
class OfferRepositoryIT extends AbstractIntegrationTest {

    @Autowired private OfferRepository offerRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private PropertyRepository propertyRepository;
    @Autowired private JdbcTemplate jdbc;

    private Long buyerId;
    private Long propertyId;

    @BeforeEach
    void createBuyerAndPublishedProperty() {
        String suffix = UUID.randomUUID().toString().replace("-", "");
        User buyer = userRepository.saveAndFlush(User.builder()
                .username("offerbuyer" + suffix.substring(0, 12))
                .email("offerbuyer" + suffix + "@example.test")
                .authProvider(AuthProvider.LOCAL)
                .seededAdmin(false)
                .enabled(true)
                .roles(new HashSet<>())
                .build());
        buyerId = buyer.getId();

        Long typeId = jdbc.queryForObject(
                "INSERT INTO property_type (name_en, name_ar) VALUES (?, ?) RETURNING id",
                Long.class, "Offer type " + suffix, "نوع " + suffix);
        Long locationId = jdbc.queryForObject(
                "INSERT INTO location (location_type, name_en, name_ar) VALUES ('GOVERNORATE', ?, ?) RETURNING id",
                Long.class, "Offer location " + suffix, "موقع " + suffix);

        Property property = new Property();
        property.setOwnerId(buyerId);
        property.setTitle("Offer integration property");
        property.setPurpose(PropertyPurpose.SALE);
        property.setPropertyTypeId(typeId);
        property.setLocationId(locationId);
        property.setPrice(new BigDecimal("500000.00"));
        property.setCurrency(Currency.EGP);
        property.setBedrooms(2);
        property.setBathrooms(1);
        property.setAreaSqm(new BigDecimal("90.00"));
        property.setStatus(PropertyStatus.PUBLISHED);
        propertyId = propertyRepository.saveAndFlush(property).getId();
    }

    @Test
    void databaseRejectsSecondActiveOfferForSameBuyerAndListing() {
        offerRepository.saveAndFlush(newOffer());

        assertThrows(DataIntegrityViolationException.class,
                () -> offerRepository.saveAndFlush(newOffer()));
    }

    @Test
    void partialUniqueIndexAllowsNewOfferAfterPriorOfferIsNoLongerActive() {
        Offer first = offerRepository.saveAndFlush(newOffer());
        first.setStatus(OfferStatus.REJECTED);
        offerRepository.saveAndFlush(first);

        Offer second = offerRepository.saveAndFlush(newOffer());

        assertEquals(OfferStatus.PENDING, second.getStatus());
        assertEquals(2, jdbc.queryForObject(
                "SELECT count(*) FROM offer WHERE buyer_id = ? AND property_id = ?",
                Integer.class, buyerId, propertyId));
    }

    @Test
    void expiryQueryIncludesTheExactBoundaryAndOnlyUnarchivedActiveOffers() {
        Instant boundary = Instant.parse("2026-12-13T10:00:00Z");
        Offer atBoundary = offerRepository.saveAndFlush(newOffer(OfferStatus.PENDING, boundary));
        Offer overdueCounter = offerRepository.saveAndFlush(
                newOffer(createPublishedProperty(), OfferStatus.COUNTERED, boundary.minusSeconds(1)));
        offerRepository.saveAndFlush(newOffer(createPublishedProperty(), OfferStatus.PENDING,
                boundary.plusSeconds(1)));
        offerRepository.saveAndFlush(newOffer(OfferStatus.REJECTED, boundary.minusSeconds(1)));
        Offer archived = newOffer(OfferStatus.PENDING, boundary.minusSeconds(1));
        archived.setArchived(true);
        offerRepository.saveAndFlush(archived);

        var due = offerRepository.findExpiredOffersForUpdate(boundary);

        assertEquals(java.util.Set.of(atBoundary.getId(), overdueCounter.getId()),
                due.stream().map(Offer::getId).collect(java.util.stream.Collectors.toSet()));
    }

    private Offer newOffer() {
        return newOffer(OfferStatus.PENDING, Instant.now().plusSeconds(604800));
    }

    private Offer newOffer(OfferStatus status, Instant expiresAt) {
        return newOffer(propertyId, status, expiresAt);
    }

    private Offer newOffer(Long offerPropertyId, OfferStatus status, Instant expiresAt) {
        Offer offer = new Offer(offerPropertyId, buyerId, new BigDecimal("125000.00"), Currency.EGP,
                "Integration test", expiresAt);
        offer.setStatus(status);
        return offer;
    }

    private Long createPublishedProperty() {
        String suffix = UUID.randomUUID().toString().replace("-", "");
        Long typeId = jdbc.queryForObject(
                "INSERT INTO property_type (name_en, name_ar) VALUES (?, ?) RETURNING id",
                Long.class, "Offer type " + suffix, "Ù†ÙˆØ¹ " + suffix);
        Long locationId = jdbc.queryForObject(
                "INSERT INTO location (location_type, name_en, name_ar) VALUES ('GOVERNORATE', ?, ?) RETURNING id",
                Long.class, "Offer location " + suffix, "Ù…ÙˆÙ‚Ø¹ " + suffix);
        Property property = new Property();
        property.setOwnerId(buyerId);
        property.setTitle("Offer expiry property");
        property.setPurpose(PropertyPurpose.SALE);
        property.setPropertyTypeId(typeId);
        property.setLocationId(locationId);
        property.setPrice(new BigDecimal("500000.00"));
        property.setCurrency(Currency.EGP);
        property.setBedrooms(2);
        property.setBathrooms(1);
        property.setAreaSqm(new BigDecimal("90.00"));
        property.setStatus(PropertyStatus.PUBLISHED);
        return propertyRepository.saveAndFlush(property).getId();
    }
}
