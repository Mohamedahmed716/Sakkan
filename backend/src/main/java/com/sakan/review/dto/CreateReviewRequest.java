package com.sakan.review.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Exactly one source must be provided; identity and agent are always resolved by the server. */
public record CreateReviewRequest(
        Long viewingId,
        Long contractId,
        @NotNull @Min(1) @Max(5) Integer rating,
        @Size(max = 1000) String comment) {

    @AssertTrue(message = "exactly one of viewingId or contractId is required")
    public boolean isSourceValid() {
        return (viewingId == null) != (contractId == null);
    }
}
