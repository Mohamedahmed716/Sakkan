package com.sakan.report.domain;

import java.util.Set;

public enum ListingReportStatus {
    OPEN,
    DISMISSED,
    REMOVED;

    public Set<ListingReportStatus> allowedTargets() {
        return switch (this) {
            case OPEN -> Set.of(DISMISSED, REMOVED);
            case DISMISSED, REMOVED -> Set.of();
        };
    }
}
