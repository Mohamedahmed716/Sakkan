package com.sakan.roommate.domain;

import java.util.Collection;
import java.util.EnumSet;

public enum LifestyleTag {
    NON_SMOKER,
    SMOKER,
    PET_FRIENDLY,
    NO_PETS,
    EARLY_BIRD,
    NIGHT_OWL,
    QUIET,
    SOCIAL,
    TIDY,
    GUESTS_OK,
    STUDIOUS,
    WORK_FROM_HOME;

    public LifestyleTag opposite() {
        return switch (this) {
            case SMOKER -> NON_SMOKER;
            case NON_SMOKER -> SMOKER;
            case PET_FRIENDLY -> NO_PETS;
            case NO_PETS -> PET_FRIENDLY;
            case EARLY_BIRD -> NIGHT_OWL;
            case NIGHT_OWL -> EARLY_BIRD;
            case QUIET -> SOCIAL;
            case SOCIAL -> QUIET;
            default -> null;
        };
    }

    public static void validateNoContradictions(Collection<LifestyleTag> tags) {
        if (tags == null || tags.isEmpty()) {
            return;
        }
        EnumSet<LifestyleTag> seen = EnumSet.noneOf(LifestyleTag.class);
        for (LifestyleTag tag : tags) {
            if (tag == null) {
                throw new IllegalArgumentException("Lifestyle tags must not contain null");
            }
            LifestyleTag conflicting = tag.opposite();
            if (conflicting != null && seen.contains(conflicting)) {
                throw new IllegalArgumentException(
                        "Contradictory lifestyle tags cannot be combined: " + conflicting + " and " + tag);
            }
            seen.add(tag);
        }
    }
}
