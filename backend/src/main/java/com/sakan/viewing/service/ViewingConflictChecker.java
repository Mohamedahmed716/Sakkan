package com.sakan.viewing.service;

import java.time.Clock;
import java.time.Instant;
import java.util.EnumSet;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.common.exception.ForbiddenOperationException;
import com.sakan.common.exception.InvalidStatusTransitionException;
import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.exception.SlotConflictException;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.property.domain.PropertyStatus;
import com.sakan.property.dto.PropertyResponse;
import com.sakan.property.service.PropertyService;
import com.sakan.viewing.domain.ViewingSlot;
import com.sakan.viewing.domain.ViewingStatus;
import com.sakan.viewing.repository.ViewingRepository;
import com.sakan.viewing.repository.ViewingSlotRepository;

/**
 * Validates that a viewing slot exists, is in the future, belongs to a PUBLISHED property not
 * owned/managed by the requester, has no active/completed viewing, and does not overlap another
 * active viewing for the same buyer while holding a pessimistic write lock on the {@link ViewingSlot}.
 */
@Service
public class ViewingConflictChecker {

    public static final Set<ViewingStatus> ACTIVE_STATUSES =
            EnumSet.of(ViewingStatus.REQUESTED, ViewingStatus.CONFIRMED, ViewingStatus.COMPLETED);

    private static final Set<ViewingStatus> BUYER_OVERLAP_STATUSES =
            EnumSet.of(ViewingStatus.REQUESTED, ViewingStatus.CONFIRMED);

    private final ViewingSlotRepository slotRepository;
    private final ViewingRepository viewingRepository;
    private final PropertyService propertyService;
    private final Clock clock;

    @Autowired
    public ViewingConflictChecker(
            ViewingSlotRepository slotRepository,
            ViewingRepository viewingRepository,
            PropertyService propertyService,
            Clock clock) {
        this.slotRepository = slotRepository;
        this.viewingRepository = viewingRepository;
        this.propertyService = propertyService;
        this.clock = clock;
    }

    public ViewingConflictChecker(
            ViewingSlotRepository slotRepository,
            ViewingRepository viewingRepository,
            PropertyService propertyService) {
        this(slotRepository, viewingRepository, propertyService, Clock.systemUTC());
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public ViewingSlot assertSlotBookable(Long slotId, AuthenticatedUser requester) {
        ViewingSlot slot = slotRepository.findByIdForUpdate(slotId)
                .orElseThrow(() -> new ResourceNotFoundException("Viewing slot " + slotId + " not found"));

        PropertyResponse property = propertyService.getById(slot.getPropertyId(), requester);
        if (property.status() != null && property.status() != PropertyStatus.PUBLISHED) {
            throw new InvalidStatusTransitionException(
                    "Viewings can only be requested on PUBLISHED properties (property "
                            + slot.getPropertyId() + " is " + property.status() + ")");
        }
        if (requester.id().equals(property.ownerId()) || requester.id().equals(property.agentId())) {
            throw new ForbiddenOperationException(
                    "Property owners and assigned agents cannot book viewings on their own property");
        }
        if (slot.getStartTime() != null && !slot.getStartTime().isAfter(Instant.now(clock))) {
            throw new SlotConflictException("Viewing slot " + slotId + " is in the past and cannot be booked");
        }
        if (viewingRepository.existsBySlotIdAndStatusIn(slotId, ACTIVE_STATUSES)) {
            throw new SlotConflictException("Viewing slot " + slotId + " is already booked");
        }
        if (slot.getStartTime() != null && slot.getEndTime() != null
                && viewingRepository.existsOverlappingActiveViewingForBuyer(
                        requester.id(), slot.getStartTime(), slot.getEndTime(), BUYER_OVERLAP_STATUSES)) {
            throw new SlotConflictException("You already have an overlapping viewing scheduled at this time");
        }

        return slot;
    }
}
