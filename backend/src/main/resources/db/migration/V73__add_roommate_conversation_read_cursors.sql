ALTER TABLE roommate_conversation
    ADD COLUMN last_read_low_message_id BIGINT NULL REFERENCES roommate_message (id) ON DELETE SET NULL,
    ADD COLUMN last_read_high_message_id BIGINT NULL REFERENCES roommate_message (id) ON DELETE SET NULL;
