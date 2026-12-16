CREATE TABLE roommate_conversation (
    id                  BIGSERIAL PRIMARY KEY,
    participant_low_id  BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    participant_high_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    last_message_at     TIMESTAMPTZ NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_roommate_conversation_participants CHECK (participant_low_id < participant_high_id),
    CONSTRAINT uq_roommate_conversation_pair UNIQUE (participant_low_id, participant_high_id)
);

CREATE INDEX idx_roommate_conversation_low_recent
    ON roommate_conversation (participant_low_id, last_message_at DESC, id DESC);
CREATE INDEX idx_roommate_conversation_high_recent
    ON roommate_conversation (participant_high_id, last_message_at DESC, id DESC);

CREATE TABLE roommate_message (
    id              BIGSERIAL PRIMARY KEY,
    conversation_id BIGINT NOT NULL REFERENCES roommate_conversation (id) ON DELETE CASCADE,
    sender_id       BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    body            VARCHAR(2000) NOT NULL,
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_roommate_message_body CHECK (length(btrim(body)) BETWEEN 1 AND 2000)
);

CREATE INDEX idx_roommate_message_conversation_page
    ON roommate_message (conversation_id, sent_at DESC, id DESC);
CREATE INDEX idx_roommate_message_sender_window
    ON roommate_message (sender_id, sent_at DESC);
