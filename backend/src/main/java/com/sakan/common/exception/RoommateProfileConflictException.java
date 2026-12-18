package com.sakan.common.exception;

// Lives in common.exception so GlobalExceptionHandler does not depend on com.sakan.roommate (ArchitectureRulesTest).
public class RoommateProfileConflictException extends RuntimeException {

    public RoommateProfileConflictException(String message) {
        super(message);
    }
}
