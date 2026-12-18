package com.sakan.report.domain;

import com.sakan.common.statemachine.StatusTransitions;

public final class ListingReportStatusTransitions {

    private static final StatusTransitions<ListingReportStatus> RULES =
            StatusTransitions.from(ListingReportStatus.class, ListingReportStatus::allowedTargets);

    private ListingReportStatusTransitions() {
    }

    public static StatusTransitions<ListingReportStatus> rules() {
        return RULES;
    }
}
