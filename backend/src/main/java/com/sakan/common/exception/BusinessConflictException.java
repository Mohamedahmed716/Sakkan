package com.sakan.common.exception;

/**
 * A domain conflict that should be represented as an RFC 7807 409 response.
 * Feature modules may specialize the title and error slug without making the
 * shared exception handler depend on feature-specific exception classes.
 */
public class BusinessConflictException extends RuntimeException {

    private final String title;
    private final String errorSlug;

    public BusinessConflictException(String title, String errorSlug, String message) {
        super(message);
        this.title = title;
        this.errorSlug = errorSlug;
    }

    public String getTitle() {
        return title;
    }

    public String getErrorSlug() {
        return errorSlug;
    }
}
