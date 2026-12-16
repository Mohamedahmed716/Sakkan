package com.sakan.review.service;

public class ReviewNotEligibleException extends RuntimeException {
    public ReviewNotEligibleException(String message) {
        super(message);
    }
}
