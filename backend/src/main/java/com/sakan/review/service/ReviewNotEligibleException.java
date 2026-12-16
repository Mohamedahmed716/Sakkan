package com.sakan.review.service;

import com.sakan.common.exception.BusinessConflictException;

public class ReviewNotEligibleException extends BusinessConflictException {
    public ReviewNotEligibleException(String message) {
        super("Review Not Eligible", "review-not-eligible", message);
    }
}
