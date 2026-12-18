-- SCRUM-270: base profile rating fields are shared with the SCRUM-286 Agent Directory work.
CREATE TABLE IF NOT EXISTS agent_profile (
    user_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    avg_rating NUMERIC(3, 2),
    review_count INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE agent_profile ADD COLUMN IF NOT EXISTS avg_rating NUMERIC(3, 2);
ALTER TABLE agent_profile ADD COLUMN IF NOT EXISTS review_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE review (
    id BIGSERIAL PRIMARY KEY,
    reviewer_id BIGINT NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    agent_id BIGINT NOT NULL REFERENCES agent_profile (user_id) ON DELETE RESTRICT,
    viewing_id BIGINT REFERENCES viewing (id) ON DELETE RESTRICT,
    -- Contract is introduced at V50, after M1's reserved migration band; eligibility is checked by ContractService.
    contract_id BIGINT,
    rating INTEGER NOT NULL,
    comment VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT chk_review_source CHECK ((viewing_id IS NOT NULL) <> (contract_id IS NOT NULL))
);

CREATE UNIQUE INDEX uq_review_viewing ON review (viewing_id) WHERE viewing_id IS NOT NULL;
CREATE UNIQUE INDEX uq_review_contract ON review (contract_id) WHERE contract_id IS NOT NULL;
CREATE INDEX idx_review_agent_created ON review (agent_id, created_at DESC);
