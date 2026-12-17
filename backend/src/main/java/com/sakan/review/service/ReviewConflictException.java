package com.sakan.review.service;

import com.sakan.common.exception.BusinessConflictException;

public class ReviewConflictException extends BusinessConflictException {
    public ReviewConflictException(String message) {
        super("Conflict", "review-conflict", message);
    }
}
