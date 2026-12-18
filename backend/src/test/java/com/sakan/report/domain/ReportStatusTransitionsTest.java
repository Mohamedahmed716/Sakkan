package com.sakan.report.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Set;

import org.junit.jupiter.api.Test;

import com.sakan.common.exception.InvalidStatusTransitionException;

class ReportStatusTransitionsTest {

    @Test
    void openReportsCanBeDismissedOrRemovedAndFinalStatesCannotTransition() {
        assertThat(ListingReportStatusTransitions.rules().isAllowed(ListingReportStatus.OPEN, ListingReportStatus.DISMISSED)).isTrue();
        assertThat(ListingReportStatusTransitions.rules().isAllowed(ListingReportStatus.OPEN, ListingReportStatus.REMOVED)).isTrue();
        assertThat(ListingReportStatusTransitions.rules().isAllowed(ListingReportStatus.DISMISSED, ListingReportStatus.REMOVED)).isFalse();
        assertThat(ListingReportStatusTransitions.rules().isAllowed(ListingReportStatus.REMOVED, ListingReportStatus.DISMISSED)).isFalse();
        assertThatThrownBy(() -> ListingReportStatusTransitions.rules().assertAllowed(ListingReportStatus.DISMISSED, ListingReportStatus.REMOVED))
                .isInstanceOf(InvalidStatusTransitionException.class);
    }
}
