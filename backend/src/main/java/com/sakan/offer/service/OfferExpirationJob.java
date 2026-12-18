package com.sakan.offer.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Scheduled trigger for the transactional offer expiry service. */
@Component
public class OfferExpirationJob {

    private static final Logger log = LoggerFactory.getLogger(OfferExpirationJob.class);

    private final OfferService offerService;

    public OfferExpirationJob(OfferService offerService) {
        this.offerService = offerService;
    }

    @Scheduled(fixedDelayString = "${app.offer.expiration-check-interval:60000}")
    public void run() {
        int expired = offerService.expireOffers();
        log.info("Offer expiry job completed: {} offer(s) marked EXPIRED", expired);
    }
}
