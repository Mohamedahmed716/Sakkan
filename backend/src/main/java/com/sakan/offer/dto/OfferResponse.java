package com.sakan.offer.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import com.sakan.common.domain.Currency;
import com.sakan.offer.domain.OfferStatus;
import com.sakan.property.domain.PropertyPurpose;

public record OfferResponse(
        Long id,
        Long propertyId,
        Long buyerId,
        BigDecimal amount,
        Currency currency,
        String message,
        OfferStatus status,
        Instant expiresAt,
        Instant createdAt,
        Instant updatedAt,
        String locationName,
        List<String> amenityNames,
        PropertyPurpose propertyPurpose) {

    public OfferResponse(
            Long id,
            Long propertyId,
            Long buyerId,
            BigDecimal amount,
            Currency currency,
            String message,
            OfferStatus status,
            Instant expiresAt,
            Instant createdAt,
            Instant updatedAt,
            String locationName,
            List<String> amenityNames) {
        this(id, propertyId, buyerId, amount, currency, message, status, expiresAt, createdAt, updatedAt,
                locationName, amenityNames, null);
    }

    public OfferResponse(
            Long id,
            Long propertyId,
            Long buyerId,
            BigDecimal amount,
            Currency currency,
            String message,
            OfferStatus status,
            Instant expiresAt,
            Instant createdAt,
            Instant updatedAt) {
        this(id, propertyId, buyerId, amount, currency, message, status, expiresAt, createdAt, updatedAt,
                null, List.of(), null);
    }
}
