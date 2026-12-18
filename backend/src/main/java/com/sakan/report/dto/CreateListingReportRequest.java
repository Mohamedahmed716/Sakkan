package com.sakan.report.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record CreateListingReportRequest(
        @Schema(description = "ID of the published listing being reported", example = "50")
        @NotNull @Positive Long propertyId,

        @Schema(description = "Why the listing should be reviewed", example = "The listing appears to be fraudulent")
        @NotBlank @Size(max = 2000) String reason) {
}
