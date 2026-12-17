CREATE INDEX IF NOT EXISTS idx_agent_profile_rating_sort
    ON agent_profile (COALESCE(avg_rating, 0.00) DESC, review_count DESC, user_id ASC);

CREATE INDEX IF NOT EXISTS idx_agent_profile_avg_rating
    ON agent_profile (avg_rating DESC NULLS LAST, review_count DESC, user_id ASC)
    WHERE avg_rating IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_roles_role_id_user_id
    ON user_roles (role_id, user_id);
