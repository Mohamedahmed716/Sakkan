CREATE TABLE listing_report (
    id          BIGSERIAL PRIMARY KEY,
    property_id BIGINT       NOT NULL REFERENCES property (id) ON DELETE RESTRICT,
    reporter_id BIGINT       NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    reason      VARCHAR(2000) NOT NULL,
    status      VARCHAR(16)  NOT NULL DEFAULT 'OPEN',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_listing_report_reason CHECK (length(btrim(reason)) > 0),
    CONSTRAINT chk_listing_report_status CHECK (status IN ('OPEN', 'DISMISSED', 'REMOVED'))
);

CREATE UNIQUE INDEX uq_listing_report_open_reporter_property
    ON listing_report (property_id, reporter_id)
    WHERE status = 'OPEN';

CREATE INDEX idx_listing_report_status_created
    ON listing_report (status, created_at DESC, id DESC);

CREATE TABLE moderation_audit (
    id              BIGSERIAL PRIMARY KEY,
    entity_type     VARCHAR(32)  NOT NULL,
    entity_id       VARCHAR(64)  NOT NULL,
    previous_status VARCHAR(16),
    new_status      VARCHAR(16)  NOT NULL,
    changed_by      VARCHAR(100) NOT NULL,
    occurred_at     TIMESTAMPTZ  NOT NULL,
    CONSTRAINT chk_moderation_audit_entity_type CHECK (entity_type IN ('Property', 'ListingReport'))
);

CREATE INDEX idx_moderation_audit_entity_occurred
    ON moderation_audit (entity_type, entity_id, occurred_at DESC, id DESC);
