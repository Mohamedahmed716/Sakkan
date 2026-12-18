-- Wave 5 (M1-P1-13, M1-P1-15, M1-P2-25): Viewing slot & appointment integrity constraints.

-- 1. M1-P1-13: Replace ON DELETE CASCADE on viewing.slot_id with ON DELETE RESTRICT so deleting a slot
--    never silently hard-deletes associated viewings.
DO $$
DECLARE
    fk_name TEXT;
BEGIN
    SELECT con.conname INTO fk_name
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = ANY(con.conkey)
    WHERE rel.relname = 'viewing'
      AND con.contype = 'f'
      AND att.attname = 'slot_id'
    LIMIT 1;

    IF fk_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE viewing DROP CONSTRAINT %I', fk_name);
    END IF;
END $$;

ALTER TABLE viewing
    ADD CONSTRAINT fk_viewing_slot
    FOREIGN KEY (slot_id) REFERENCES viewing_slot (id) ON DELETE RESTRICT;

-- 2. M1-P1-15: Include COMPLETED in uq_viewing_active_slot so a completed slot cannot be rebooked.
DROP INDEX IF EXISTS uq_viewing_active_slot;
CREATE UNIQUE INDEX uq_viewing_active_slot
    ON viewing (slot_id)
    WHERE status IN ('REQUESTED', 'CONFIRMED', 'COMPLETED');

-- 3. M1-P2-25: Prevent concurrent overlapping viewing slots on the same property via GiST exclusion.
CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'excl_viewing_slot_no_overlap'
    ) THEN
        ALTER TABLE viewing_slot
            ADD CONSTRAINT excl_viewing_slot_no_overlap
            EXCLUDE USING gist (
                property_id WITH =,
                tstzrange(start_time, end_time, '[)') WITH &&
            );
    END IF;
END $$;
