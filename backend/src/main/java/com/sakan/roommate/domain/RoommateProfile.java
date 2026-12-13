package com.sakan.roommate.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

import com.sakan.common.domain.Currency;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "roommate_profile")
public class RoommateProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, unique = true, updatable = false)
    private Long tenantId;

    @Column(name = "city_id", nullable = false)
    private Long cityId;

    @Column(name = "budget_min", nullable = false, precision = 12, scale = 2)
    private BigDecimal budgetMin;

    @Column(name = "budget_max", nullable = false, precision = 12, scale = 2)
    private BigDecimal budgetMax;

    @Enumerated(EnumType.STRING)
    @Column(name = "budget_currency", nullable = false, length = 3)
    private Currency budgetCurrency;

    @Column(name = "move_in_date", nullable = false)
    private LocalDate moveInDate;

    @Column(name = "bio", length = 500)
    private String bio;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "roommate_profile_tag", joinColumns = @JoinColumn(name = "profile_id"))
    @Column(name = "tag", nullable = false, length = 40)
    @Enumerated(EnumType.STRING)
    private Set<LifestyleTag> lifestyleTags = new LinkedHashSet<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected RoommateProfile() {
    }

    public static RoommateProfile create(
            Long tenantId,
            Long cityId,
            BigDecimal budgetMin,
            BigDecimal budgetMax,
            Currency budgetCurrency,
            LocalDate moveInDate,
            Collection<LifestyleTag> lifestyleTags,
            String bio,
            Instant now) {
        if (tenantId == null) {
            throw new IllegalArgumentException("tenantId must not be null");
        }
        validateFields(cityId, budgetMin, budgetMax, budgetCurrency, moveInDate, lifestyleTags);

        RoommateProfile profile = new RoommateProfile();
        profile.tenantId = tenantId;
        profile.cityId = cityId;
        profile.budgetMin = budgetMin;
        profile.budgetMax = budgetMax;
        profile.budgetCurrency = budgetCurrency;
        profile.moveInDate = moveInDate;
        profile.lifestyleTags = copyTags(lifestyleTags);
        profile.bio = normalizeBio(bio);
        profile.active = true;
        profile.createdAt = now;
        profile.updatedAt = now;
        return profile;
    }

    public void update(
            Long cityId,
            BigDecimal budgetMin,
            BigDecimal budgetMax,
            Currency budgetCurrency,
            LocalDate moveInDate,
            Collection<LifestyleTag> lifestyleTags,
            String bio,
            boolean active,
            Instant now) {
        validateFields(cityId, budgetMin, budgetMax, budgetCurrency, moveInDate, lifestyleTags);

        this.cityId = cityId;
        this.budgetMin = budgetMin;
        this.budgetMax = budgetMax;
        this.budgetCurrency = budgetCurrency;
        this.moveInDate = moveInDate;
        this.lifestyleTags.clear();
        if (lifestyleTags != null) {
            this.lifestyleTags.addAll(lifestyleTags);
        }
        this.bio = normalizeBio(bio);
        this.active = active;
        this.updatedAt = now;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) {
            createdAt = now;
        }
        if (updatedAt == null) {
            updatedAt = now;
        }
    }

    @PreUpdate
    void onUpdate() {
        // Preserve explicit Clock-stamped timestamps supplied by domain update methods.
        if (updatedAt == null) {
            updatedAt = Instant.now();
        }
    }

    private static void validateFields(
            Long cityId,
            BigDecimal budgetMin,
            BigDecimal budgetMax,
            Currency budgetCurrency,
            LocalDate moveInDate,
            Collection<LifestyleTag> lifestyleTags) {
        if (cityId == null) {
            throw new IllegalArgumentException("cityId must not be null");
        }
        if (budgetMin == null || budgetMax == null) {
            throw new IllegalArgumentException("budgetMin and budgetMax must not be null");
        }
        if (budgetMin.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("budgetMin must be positive");
        }
        if (budgetMax.compareTo(budgetMin) < 0) {
            throw new IllegalArgumentException("budgetMax must be greater than or equal to budgetMin");
        }
        if (budgetCurrency == null) {
            throw new IllegalArgumentException("budgetCurrency must not be null");
        }
        if (moveInDate == null) {
            throw new IllegalArgumentException("moveInDate must not be null");
        }
        LifestyleTag.validateNoContradictions(lifestyleTags);
    }

    private static Set<LifestyleTag> copyTags(Collection<LifestyleTag> tags) {
        if (tags == null || tags.isEmpty()) {
            return new LinkedHashSet<>();
        }
        return new LinkedHashSet<>(tags);
    }

    private static String normalizeBio(String bio) {
        if (bio == null) {
            return null;
        }
        String trimmed = bio.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public Long getId() {
        return id;
    }

    public Long getTenantId() {
        return tenantId;
    }

    public Long getCityId() {
        return cityId;
    }

    public BigDecimal getBudgetMin() {
        return budgetMin;
    }

    public BigDecimal getBudgetMax() {
        return budgetMax;
    }

    public Currency getBudgetCurrency() {
        return budgetCurrency;
    }

    public LocalDate getMoveInDate() {
        return moveInDate;
    }

    public String getBio() {
        return bio;
    }

    public boolean isActive() {
        return active;
    }

    public Set<LifestyleTag> getLifestyleTags() {
        return Collections.unmodifiableSet(lifestyleTags);
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
