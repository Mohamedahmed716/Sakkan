-- Wave 3 (M1-P2-16): Seed districts under Heliopolis so owners/agents can create listings there via Form #4.
INSERT INTO location (parent_id, location_type, name_en, name_ar)
SELECT c.id, 'DISTRICT', v.name_en, v.name_ar
FROM location c
CROSS JOIN (VALUES
    ('Korba', 'الكوربة'),
    ('El-Merghany', 'المرغني')
) AS v(name_en, name_ar)
WHERE c.name_en = 'Heliopolis' AND c.location_type = 'CITY'
ON CONFLICT DO NOTHING;
