-- IF NOT EXISTS guards keep BaselineMigrationIT (both clean and scrum23_legacy) idempotent.
CREATE TABLE IF NOT EXISTS roommate_profile (
    id              BIGSERIAL      PRIMARY KEY,
    tenant_id       BIGINT         NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    city_id         BIGINT         NOT NULL REFERENCES location (id) ON DELETE RESTRICT,
    budget_min      NUMERIC(12, 2) NOT NULL,
    budget_max      NUMERIC(12, 2) NOT NULL,
    budget_currency VARCHAR(3)     NOT NULL,
    move_in_date    DATE           NOT NULL,
    bio             VARCHAR(500)   NULL,
    active          BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_roommate_profile_budget_positive CHECK (budget_min > 0 AND budget_max >= budget_min),
    CONSTRAINT chk_roommate_profile_currency CHECK (budget_currency IN ('EGP', 'USD'))
);

CREATE TABLE IF NOT EXISTS roommate_profile_tag (
    profile_id BIGINT      NOT NULL REFERENCES roommate_profile (id) ON DELETE CASCADE,
    tag        VARCHAR(40) NOT NULL,
    PRIMARY KEY (profile_id, tag),
    CONSTRAINT chk_roommate_profile_tag CHECK (
        tag IN (
            'NON_SMOKER',
            'SMOKER',
            'PET_FRIENDLY',
            'NO_PETS',
            'EARLY_BIRD',
            'NIGHT_OWL',
            'QUIET',
            'SOCIAL',
            'TIDY',
            'GUESTS_OK',
            'STUDIOUS',
            'WORK_FROM_HOME'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_roommate_profile_active_city
    ON roommate_profile (active, city_id);

CREATE INDEX IF NOT EXISTS idx_roommate_profile_active_budget
    ON roommate_profile (active, budget_currency, budget_min, budget_max);
