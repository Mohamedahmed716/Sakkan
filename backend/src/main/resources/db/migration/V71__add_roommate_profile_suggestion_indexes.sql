-- SCRUM-333 / SCRUM-337: partial covering indexes for top-500 active candidate pre-filtering
-- ordered by updated_at DESC, id ASC (supports Index-Only Scans on tenant_id <> :me).
CREATE INDEX IF NOT EXISTS idx_roommate_profile_active_city_updated
    ON roommate_profile (city_id, updated_at DESC, id ASC)
    INCLUDE (tenant_id)
    WHERE active = TRUE;

CREATE INDEX IF NOT EXISTS idx_roommate_profile_active_updated
    ON roommate_profile (updated_at DESC, id ASC)
    INCLUDE (tenant_id, city_id)
    WHERE active = TRUE;
