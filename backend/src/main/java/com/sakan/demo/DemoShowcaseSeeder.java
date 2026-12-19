package com.sakan.demo;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Rich, interconnected showcase data seeder covering all 10 Sakan modules:
 * users (all 5 roles), showcase properties with real generated JPEG images, viewing slots &
 * appointments, offers, rental contracts & monthly payment schedules, maintenance tickets &
 * history, WhatsApp leads, agent reviews & directory ratings, roommate profiles & messaging,
 * and listing moderation reports.
 *
 * <p>Enabled via {@code app.demo.showcase-enabled=true} (default {@code true} outside {@code test})
 * and idempotent per record so newly added seed entries are safely inserted on existing databases.
 */
@Component
@Profile("!test")
@ConditionalOnProperty(name = "app.demo.showcase-enabled", havingValue = "true")
public class DemoShowcaseSeeder {

    private static final Logger log = LoggerFactory.getLogger(DemoShowcaseSeeder.class);
    static final String DEMO_PASSWORD = "Password123!";
    static final String MARKER_USERNAME = "owner_ahmed";

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final DemoShowcaseImageGenerator imageGenerator;

    public DemoShowcaseSeeder(
            JdbcTemplate jdbc,
            PasswordEncoder passwordEncoder,
            DemoShowcaseImageGenerator imageGenerator) {
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.imageGenerator = imageGenerator;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void seedOnStartup() {
        seedIfNeeded();
    }

    @Transactional
    public void seedIfNeeded() {
        SeedStats stats = new SeedStats();
        String hash = passwordEncoder.encode(DEMO_PASSWORD);
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        LocalDate today = LocalDate.now(ZoneOffset.UTC);

        // 1. Users (all 5 roles; seeded ADMIN left untouched and never owns demo listings)
        long ownerAhmed = ensureUser(stats, "owner_ahmed", "ahmed.mansour@sakan.demo", hash, "+201001112201", "OWNER");
        long ownerSalma = ensureUser(stats, "owner_salma", "salma.elsayed@sakan.demo", hash, "+201001112202", "OWNER");

        long agentKarim = ensureUser(stats, "agent_karim", "karim.nabil@sakan.demo", hash, "+201001112203", "AGENT");
        long agentNadia = ensureUser(stats, "agent_nadia", "nadia.hassan@sakan.demo", hash, "+201001112204", "AGENT");
        long agentOmar = ensureUser(stats, "agent_omar", "omar.tarek@sakan.demo", hash, "+201001112205", "AGENT");
        ensureAgentProfile(stats, agentKarim);
        ensureAgentProfile(stats, agentNadia);
        ensureAgentProfile(stats, agentOmar);

        long tenantYoussef = ensureUser(stats, "tenant_youssef", "youssef.adel@sakan.demo", hash, "+201001112206", "BUYER_TENANT");
        long tenantMariam = ensureUser(stats, "tenant_mariam", "mariam.tarek@sakan.demo", hash, "+201001112207", "BUYER_TENANT");
        long tenantAli = ensureUser(stats, "tenant_ali", "ali.mostafa@sakan.demo", hash, "+201001112208", "BUYER_TENANT");
        long tenantHana = ensureUser(stats, "tenant_hana", "hana.samir@sakan.demo", hash, "+201001112209", "BUYER_TENANT");
        long tenantZiad = ensureUser(stats, "tenant_ziad", "ziad.kamal@sakan.demo", hash, "+201001112210", "BUYER_TENANT");

        long staffHassan = ensureUser(stats, "staff_hassan", "hassan.tech@sakan.demo", hash, "+201001112211", "MAINTENANCE_STAFF");
        long staffKhaled = ensureUser(stats, "staff_khaled", "khaled.tech@sakan.demo", hash, "+201001112212", "MAINTENANCE_STAFF");

        List<Long> propertyTypes = jdbc.queryForList("SELECT id FROM property_type ORDER BY id", Long.class);
        List<Long> amenities = jdbc.queryForList("SELECT id FROM amenity ORDER BY id", Long.class);
        List<Long> listingLocations = jdbc.queryForList(
                "SELECT id FROM location WHERE location_type IN ('DISTRICT', 'COMPOUND') ORDER BY id", Long.class);
        List<Long> cities = jdbc.queryForList(
                "SELECT id FROM location WHERE location_type = 'CITY' ORDER BY id", Long.class);
        if (propertyTypes.isEmpty() || listingLocations.isEmpty() || cities.isEmpty()) {
            throw new IllegalStateException("Reference data (property_type, location) must be seeded before DemoShowcaseSeeder.");
        }

        // 2. Showcase Properties (24 rich listings: 16 PUBLISHED, 2 DRAFT, 3 RENTED, 2 SOLD, 1 ARCHIVED)
        record PropSpec(String slug, long ownerId, Long agentId, String title, String desc,
                        String purpose, int typeIdx, int locIdx, String price, String currency,
                        int beds, int baths, String area, String status) {}

        List<PropSpec> specs = List.of(
                // 16 PUBLISHED showcase listings (mix SALE/RENT, EGP/USD, owner-only & agent-managed)
                new PropSpec("maadi-degla-apt", ownerAhmed, agentKarim,
                        "Sunlit 3BR Apartment in Maadi Degla — شقة مشمسة بالمعادي",
                        "Corner 3-bedroom apartment with wide balcony overlooking quiet greenery in Maadi Degla, steps from metro and cafes.",
                        "RENT", 0, 0, "24000.00", "EGP", 3, 2, "165.00", "PUBLISHED"),
                new PropSpec("new-cairo-mivida-villa", ownerSalma, agentNadia,
                        "Standalone Garden Villa in New Cairo — فيلا مستقلة بالتجمع",
                        "Modern standalone villa with landscaped garden, shaded terrace, private garage, and 24/7 compound security.",
                        "SALE", 1, 1, "18500000.00", "EGP", 5, 4, "390.00", "PUBLISHED"),
                new PropSpec("zamalek-nile-duplex", ownerAhmed, agentKarim,
                        "Nile-View Luxury Duplex in Zamalek — دوبلكس فاخر بالزمالك",
                        "High-floor duplex with panoramic Nile sunset views, marble reception, smart HVAC, and concierge service.",
                        "RENT", 2, 2, "2200.00", "USD", 4, 3, "275.00", "PUBLISHED"),
                new PropSpec("sheikh-zayed-studio", ownerSalma, null,
                        "Cozy Furnished Studio near Arkan Plaza — ستوديو مفروش بالشيخ زايد",
                        "Move-in ready modern studio with fiber internet, kitchenette, and walkable access to dining and business hubs.",
                        "RENT", 3, 3, "13500.00", "EGP", 1, 1, "62.00", "PUBLISHED"),
                new PropSpec("new-cairo-townhouse", ownerAhmed, agentNadia,
                        "Park-Facing Townhouse in Fifth Settlement — تاون هاوس بالتجمع الخامس",
                        "Family townhouse with rooftop lounge, maid room, and direct pedestrian access to the central park.",
                        "SALE", 4, 4, "11200000.00", "EGP", 4, 3, "240.00", "PUBLISHED"),
                new PropSpec("smart-village-office", ownerSalma, agentOmar,
                        "Grade-A Furnished Office Suite — مكتب إداري مجهز بالكامل",
                        "Ready-to-operate corporate office with glass meeting rooms, reception lounge, and reserved underground parking.",
                        "RENT", 5, 5, "1850.00", "USD", 0, 2, "145.00", "PUBLISHED"),
                new PropSpec("alex-stanley-apt", ownerAhmed, agentOmar,
                        "Sea-View Apartment near Stanley Bridge — شقة تطل على البحر بالإسكندرية",
                        "Bright Mediterranean-view apartment with open kitchen, double-glazed windows, and elevator access.",
                        "SALE", 0, 6, "6400000.00", "EGP", 3, 2, "155.00", "PUBLISHED"),
                new PropSpec("heliopolis-korba-flat", ownerSalma, agentKarim,
                        "Classic High-Ceiling Flat in Korba Heliopolis — شقة كلاسيك بالكوربة",
                        "Renovated heritage apartment featuring wooden parquet floors, sunlit arches, and prime Korba walkability.",
                        "RENT", 0, 7, "21000.00", "EGP", 3, 2, "180.00", "PUBLISHED"),
                new PropSpec("zayed-compound-villa", ownerAhmed, agentNadia,
                        "Contemporary Pool Villa in Sheikh Zayed — فيلا بحمام سباحة",
                        "Private heated pool, double-height living room, solar water heating, and landscaped courtyard.",
                        "SALE", 1, 8, "420000.00", "USD", 5, 5, "430.00", "PUBLISHED"),
                new PropSpec("maadi-sarayat-duplex", ownerSalma, agentKarim,
                        "Garden Duplex in Maadi Sarayat — دوبلكس بحديقة سرايات المعادي",
                        "Quiet leafy street duplex with private 120 sqm garden, wood deck, and renovated kitchen.",
                        "RENT", 2, 9, "38000.00", "EGP", 4, 3, "260.00", "PUBLISHED"),
                new PropSpec("nasr-city-apt", ownerAhmed, null,
                        "Renovated 2BR Family Apartment — شقة مجددة بالكامل لأسرة",
                        "Freshly painted 2-bedroom apartment close to universities, transit lines, and supermarkets.",
                        "RENT", 0, 10, "14500.00", "EGP", 2, 1, "115.00", "PUBLISHED"),
                new PropSpec("new-cairo-studio-usd", ownerSalma, agentOmar,
                        "Executive Serviced Studio for Expats — ستوديو فندقي بالتجمع",
                        "Fully serviced studio with gym access, weekly housekeeping, and fast fiber connection.",
                        "RENT", 3, 11, "750.00", "USD", 1, 1, "58.00", "PUBLISHED"),
                new PropSpec("giza-townhouse-sale", ownerAhmed, agentNadia,
                        "Corner Townhouse with Roof Terrace — تاون هاوس ناصية بروف",
                        "Bright corner unit overlooking green spine with private driveway and pergola roof.",
                        "SALE", 4, 12, "9800000.00", "EGP", 3, 3, "225.00", "PUBLISHED"),
                new PropSpec("cairo-boutique-office", ownerSalma, null,
                        "Boutique Creative Studio & Office — مقر إداري حديث",
                        "Open-plan workspace with acoustic ceilings, pantry, and dual high-speed internet lines.",
                        "SALE", 5, 13, "7200000.00", "EGP", 0, 2, "130.00", "PUBLISHED"),
                new PropSpec("maadi-modern-2br", ownerAhmed, agentKarim,
                        "Modern 2BR Apartment near CSA Maadi — شقة مودرن بالمعادي",
                        "Minimalist interior with built-in wardrobes, central AC, and sunlit balcony.",
                        "RENT", 0, 14, "19500.00", "EGP", 2, 2, "128.00", "PUBLISHED"),
                new PropSpec("alex-san-stefano-sale", ownerSalma, agentOmar,
                        "Panoramic Penthouse in Alexandria — بنتهاوس بانوراما بالإسكندرية",
                        "Top-floor residence with wrap-around sea terrace, modern kitchen, and private parking bay.",
                        "SALE", 2, 15, "265000.00", "USD", 4, 3, "290.00", "PUBLISHED"),

                // 2 DRAFT listings (for owner_ahmed to demo Edit / Publish / Archive)
                new PropSpec("draft-new-cairo-loft", ownerAhmed, agentKarim,
                        "Draft Loft Apartment in New Cairo — شقة لوفت قيد التجهيز",
                        "Upcoming loft-style apartment currently being photographed prior to publishing.",
                        "RENT", 0, 0, "26000.00", "EGP", 2, 2, "140.00", "DRAFT"),
                new PropSpec("draft-zayed-office", ownerAhmed, null,
                        "Draft Commercial Office Space — مكتب إداري مسودة",
                        "Shell-and-core commercial office space preparing floor plan documentation.",
                        "SALE", 5, 1, "5900000.00", "EGP", 0, 1, "110.00", "DRAFT"),

                // 3 RENTED listings (linked to 3 ACTIVE rental contracts below)
                new PropSpec("rented-maadi-youssef", ownerAhmed, agentKarim,
                        "Leased 2BR Residence in Maadi — شقة مؤجرة بالمعادي",
                        "Bright 2-bedroom apartment under active annual lease with full amenities.",
                        "RENT", 0, 2, "18000.00", "EGP", 2, 2, "135.00", "RENTED"),
                new PropSpec("rented-new-cairo-mariam", ownerSalma, agentNadia,
                        "Leased Garden Apartment in New Cairo — شقة بحديقة مؤجرة",
                        "Ground-floor garden apartment under active residential contract.",
                        "RENT", 0, 3, "22000.00", "EGP", 3, 2, "170.00", "RENTED"),
                new PropSpec("rented-alex-ali", ownerAhmed, agentOmar,
                        "Leased Coastal Flat in Alexandria — شقة ساحلية مؤجرة",
                        "Comfortable 2-bedroom coastal apartment under active lease.",
                        "RENT", 0, 4, "15000.00", "EGP", 2, 1, "120.00", "RENTED"),

                // 2 SOLD listings (linked to 2 ACCEPTED sale offers below)
                new PropSpec("sold-villa-zayed", ownerAhmed, agentNadia,
                        "Sold Signature Villa in Sheikh Zayed — فيلا مباعة بالشيخ زايد",
                        "Closed luxury standalone villa sale in gated Sheikh Zayed compound.",
                        "SALE", 1, 5, "16200000.00", "EGP", 5, 4, "360.00", "SOLD"),
                new PropSpec("sold-duplex-zamalek", ownerSalma, agentKarim,
                        "Sold Heritage Duplex in Zamalek — دوبلكس مباع بالزمالك",
                        "Closed duplex transaction featuring classic architecture and Nile breeze.",
                        "SALE", 2, 6, "310000.00", "USD", 4, 3, "265.00", "SOLD"),

                // 1 ARCHIVED listing (linked to a REMOVED moderation report below)
                new PropSpec("archived-removed-listing", ownerSalma, null,
                        "Archived Unverified Listing — إعلان مؤرشف بعد المراجعة",
                        "Listing archived by platform moderation following a verified user report.",
                        "RENT", 3, 7, "9500.00", "EGP", 1, 1, "55.00", "ARCHIVED")
        );

        List<Long> propertyIds = new ArrayList<>();
        for (int i = 0; i < specs.size(); i++) {
            PropSpec s = specs.get(i);
            long typeId = propertyTypes.get(s.typeIdx() % propertyTypes.size());
            long locId = listingLocations.get(s.locIdx() % listingLocations.size());
            long propId = ensureProperty(stats,
                    s.ownerId(), s.agentId(), s.title(), s.desc(), s.purpose(),
                    typeId, locId, new BigDecimal(s.price()), s.currency(),
                    s.beds(), s.baths(), new BigDecimal(s.area()), s.status());
            propertyIds.add(propId);

            // Link 3 realistic amenities per property
            for (int a = 0; a < Math.min(3, amenities.size()); a++) {
                long amenityId = amenities.get((i + a) % amenities.size());
                ensurePropertyAmenity(stats, propId, amenityId);
            }

            // Persist 2 real JPEG images + thumbnails via ImageStorage for every non-archived listing
            if (!"ARCHIVED".equals(s.status())) {
                ensurePropertyImage(stats, propId, s.slug() + "-1", s.title(),
                        s.purpose() + " • " + s.currency(), s.typeIdx(), 0, true);
                ensurePropertyImage(stats, propId, s.slug() + "-2", s.title() + " (Interior)",
                        s.beds() + " BD • " + s.area() + " sqm", s.typeIdx() + 2, 1, false);
            }
        }

        // Key property IDs for interconnected flows
        long propPubMaadi = propertyIds.get(0);       // ownerAhmed + agentKarim (RENT)
        long propPubVilla = propertyIds.get(1);       // ownerSalma + agentNadia (SALE)
        long propPubZamalek = propertyIds.get(2);     // ownerAhmed + agentKarim (RENT USD)
        long propPubStudio = propertyIds.get(3);      // ownerSalma (RENT)
        long propPubTownhouse = propertyIds.get(4);   // ownerAhmed + agentNadia (SALE)
        long propPubOffice = propertyIds.get(5);      // ownerSalma + agentOmar (RENT USD)
        long propPubAlex = propertyIds.get(6);        // ownerAhmed + agentOmar (SALE)
        long propPubKorba = propertyIds.get(7);       // ownerSalma + agentKarim (RENT)
        long propRentedYoussef = propertyIds.get(18); // ownerAhmed + agentKarim (RENTED)
        long propRentedMariam = propertyIds.get(19);  // ownerSalma + agentNadia (RENTED)
        long propRentedAli = propertyIds.get(20);     // ownerAhmed + agentOmar (RENTED)
        long propSoldVilla = propertyIds.get(21);     // ownerAhmed + agentNadia (SOLD)
        long propSoldDuplex = propertyIds.get(22);    // ownerSalma + agentKarim (SOLD)
        long propArchived = propertyIds.get(23);      // ownerSalma (ARCHIVED)

        // 3. Viewing Slots & Viewings
        // 4 future unbooked slots on PUBLISHED properties so buyers can book immediately
        ensureOpenViewingSlot(stats, propPubMaadi, ownerAhmed, 1, dayHour(today, 2, 10));
        ensureOpenViewingSlot(stats, propPubMaadi, ownerAhmed, 2, dayHour(today, 3, 10));
        ensureOpenViewingSlot(stats, propPubVilla, ownerSalma, 1, dayHour(today, 2, 11));
        ensureOpenViewingSlot(stats, propPubZamalek, agentKarim, 1, dayHour(today, 4, 14));

        // Booked slots & viewings across REQUESTED, CONFIRMED, COMPLETED (reviewed + unreviewed), CANCELLED
        ensureBookedViewing(stats, propPubMaadi, agentKarim, dayHour(today, 5, 10),
                tenantYoussef, "REQUESTED", "Looking forward to checking the balcony sunlight.");
        ensureBookedViewing(stats, propPubVilla, agentNadia, dayHour(today, 5, 12),
                tenantMariam, "REQUESTED", "Interested in garden size and parking.");
        ensureBookedViewing(stats, propPubZamalek, agentKarim, dayHour(today, 6, 14),
                tenantYoussef, "CONFIRMED", "Confirmed afternoon tour.");
        ensureBookedViewing(stats, propPubOffice, agentOmar, dayHour(today, 6, 16),
                tenantAli, "CONFIRMED", "Checking floor plan for team.");

        // Past COMPLETED viewings on agent-managed properties
        long viewingCompKarimReviewed = ensureBookedViewing(stats, propPubKorba, agentKarim, dayHour(today, -12, 11),
                tenantMariam, "COMPLETED", "Great tour of Korba apartment.");
        long viewingCompNadiaReviewed = ensureBookedViewing(stats, propPubTownhouse, agentNadia, dayHour(today, -10, 11),
                tenantAli, "COMPLETED", "Very informative walkthrough.");
        long viewingCompOmarReviewed = ensureBookedViewing(stats, propPubAlex, agentOmar, dayHour(today, -9, 11),
                tenantHana, "COMPLETED", "Helpful viewing in Alexandria.");

        // Unreviewed COMPLETED viewing for tenant_youssef with agent_karim -> triggers "Rate this agent" in My Viewings!
        ensureBookedViewing(stats, propPubMaadi, agentKarim, dayHour(today, -5, 15),
                tenantYoussef, "COMPLETED", "Completed tour — ready to rate agent_karim!");

        // CANCELLED viewing
        ensureBookedViewing(stats, propPubStudio, ownerSalma, dayHour(today, 7, 13),
                tenantHana, "CANCELLED", "Rescheduling for next week.");

        // 4. Offers across every status
        ensureOffer(stats, propPubMaadi, tenantYoussef, new BigDecimal("23000.00"), "EGP",
                "Offering 23,000 EGP/month for a 12-month lease.", "PENDING", now.plus(6, ChronoUnit.DAYS));
        ensureOffer(stats, propPubStudio, tenantMariam, new BigDecimal("13000.00"), "EGP",
                "Countered by owner at 13,000 EGP/month.", "COUNTERED", now.plus(5, ChronoUnit.DAYS));

        long offerAccRent1 = ensureOffer(stats, propRentedYoussef, tenantYoussef, new BigDecimal("18000.00"), "EGP",
                "Accepted 12-month rental offer.", "ACCEPTED", now.minus(60, ChronoUnit.DAYS));
        long offerAccRent2 = ensureOffer(stats, propRentedMariam, tenantMariam, new BigDecimal("22000.00"), "EGP",
                "Accepted garden apartment rental offer.", "ACCEPTED", now.minus(55, ChronoUnit.DAYS));
        long offerAccRent3 = ensureOffer(stats, propRentedAli, tenantAli, new BigDecimal("15000.00"), "EGP",
                "Accepted Alexandria rental offer.", "ACCEPTED", now.minus(50, ChronoUnit.DAYS));

        ensureOffer(stats, propSoldVilla, tenantHana, new BigDecimal("16200000.00"), "EGP",
                "Accepted full cash purchase offer.", "ACCEPTED", now.minus(30, ChronoUnit.DAYS));
        ensureOffer(stats, propSoldDuplex, tenantYoussef, new BigDecimal("310000.00"), "USD",
                "Accepted USD sale offer.", "ACCEPTED", now.minus(25, ChronoUnit.DAYS));

        ensureOffer(stats, propPubVilla, tenantAli, new BigDecimal("16500000.00"), "EGP",
                "Below owner reserve price.", "REJECTED", now.minus(15, ChronoUnit.DAYS));
        ensureOffer(stats, propPubTownhouse, tenantHana, new BigDecimal("10400000.00"), "EGP",
                "Expired prior to owner response.", "EXPIRED", now.minus(10, ChronoUnit.DAYS));

        // 5. Rental Contracts (3 ACTIVE) & Monthly Payment Schedules (PAID + OVERDUE + PENDING)
        LocalDate defaultContractStart = today.minusMonths(3).withDayOfMonth(1);
        LocalDate defaultContractEnd = today.plusMonths(9).withDayOfMonth(1);

        ContractRef contractYoussef = ensureContract(stats, offerAccRent1, propRentedYoussef, ownerAhmed, tenantYoussef,
                defaultContractStart, defaultContractEnd, new BigDecimal("18000.00"), "EGP", "ACTIVE");
        ensureMonthlyPayments(stats, contractYoussef.id(), contractYoussef.startDate(), new BigDecimal("18000.00"), "EGP", now);

        ContractRef contractMariam = ensureContract(stats, offerAccRent2, propRentedMariam, ownerSalma, tenantMariam,
                defaultContractStart, defaultContractEnd, new BigDecimal("22000.00"), "EGP", "ACTIVE");
        ensureMonthlyPayments(stats, contractMariam.id(), contractMariam.startDate(), new BigDecimal("22000.00"), "EGP", now);

        ContractRef contractAli = ensureContract(stats, offerAccRent3, propRentedAli, ownerAhmed, tenantAli,
                defaultContractStart, defaultContractEnd, new BigDecimal("15000.00"), "EGP", "ACTIVE");
        ensureMonthlyPayments(stats, contractAli.id(), contractAli.startDate(), new BigDecimal("15000.00"), "EGP", now);

        // 6. Maintenance Tickets & History (OPEN, ASSIGNED, IN_PROGRESS, RESOLVED)
        long tOpen = ensureTicket(stats, propRentedYoussef, contractYoussef.id(), tenantYoussef, null,
                "PLUMBING", "URGENT", "OPEN", "Kitchen sink pipe leak",
                "Water dripping under the kitchen sink cabinet whenever the faucet runs.", "Weekdays after 5 PM");
        ensureTicketHistory(stats, tOpen, null, "OPEN", null, "user:" + tenantYoussef, now.minus(2, ChronoUnit.DAYS));

        long tAssigned = ensureTicket(stats, propRentedMariam, contractMariam.id(), tenantMariam, staffHassan,
                "HVAC", "HIGH", "ASSIGNED", "Master bedroom AC not cooling",
                "AC blows warm air and displays error E3 after 10 minutes.", "Saturday morning 10 AM");
        ensureTicketHistory(stats, tAssigned, null, "OPEN", null, "user:" + tenantMariam, now.minus(4, ChronoUnit.DAYS));
        ensureTicketHistory(stats, tAssigned, "OPEN", "ASSIGNED", staffHassan, "user:" + ownerSalma, now.minus(3, ChronoUnit.DAYS));

        long tInProgress = ensureTicket(stats, propRentedAli, contractAli.id(), tenantAli, staffKhaled,
                "ELECTRICAL", "MEDIUM", "IN_PROGRESS", "Balcony light switch sparks",
                "Switch flickers and needs replacement before evening use.", "Any afternoon");
        ensureTicketHistory(stats, tInProgress, null, "OPEN", null, "user:" + tenantAli, now.minus(6, ChronoUnit.DAYS));
        ensureTicketHistory(stats, tInProgress, "OPEN", "ASSIGNED", staffKhaled, "user:" + ownerAhmed, now.minus(5, ChronoUnit.DAYS));
        ensureTicketHistory(stats, tInProgress, "ASSIGNED", "IN_PROGRESS", staffKhaled, "user:" + staffKhaled, now.minus(4, ChronoUnit.DAYS));

        long tResolved = ensureTicket(stats, propRentedYoussef, contractYoussef.id(), tenantYoussef, staffHassan,
                "APPLIANCE", "LOW", "RESOLVED", "Water heater thermostat calibration",
                "Hot water temperature fluctuated; thermostat was replaced and tested.", "Flexible");
        ensureTicketHistory(stats, tResolved, null, "OPEN", null, "user:" + tenantYoussef, now.minus(15, ChronoUnit.DAYS));
        ensureTicketHistory(stats, tResolved, "OPEN", "ASSIGNED", staffHassan, "user:" + ownerAhmed, now.minus(14, ChronoUnit.DAYS));
        ensureTicketHistory(stats, tResolved, "ASSIGNED", "IN_PROGRESS", staffHassan, "user:" + staffHassan, now.minus(13, ChronoUnit.DAYS));
        ensureTicketHistory(stats, tResolved, "IN_PROGRESS", "RESOLVED", staffHassan, "user:" + staffHassan, now.minus(12, ChronoUnit.DAYS));

        // 7. WhatsApp Leads (NEW, CONTACTED, CLOSED)
        ensureLead(stats, propPubMaadi, tenantYoussef, "NEW");
        ensureLead(stats, propPubVilla, tenantMariam, "NEW");
        ensureLead(stats, propPubZamalek, tenantAli, "CONTACTED");
        ensureLead(stats, propPubKorba, tenantHana, "CONTACTED");
        ensureLead(stats, propPubStudio, tenantZiad, "CLOSED");

        // 8. Agent Reviews (strictly XOR viewing_id / contract_id) + exact agent_profile ratings
        ensureReview(stats, tenantMariam, agentKarim, viewingCompKarimReviewed, null, 5,
                "Karim was punctual, transparent about service fees, and super responsive.");
        ensureReview(stats, tenantYoussef, agentKarim, null, contractYoussef.id(), 5,
                "Smooth contract signing and clear handover checklist.");
        ensureReview(stats, tenantAli, agentNadia, viewingCompNadiaReviewed, null, 4,
                "Nadia knew every detail of the Fifth Settlement compound.");
        ensureReview(stats, tenantMariam, agentNadia, null, contractMariam.id(), 5,
                "Excellent follow-through from viewing to move-in.");
        ensureReview(stats, tenantHana, agentOmar, viewingCompOmarReviewed, null, 4,
                "Good market knowledge in Alexandria.");
        ensureReview(stats, tenantAli, agentOmar, null, contractAli.id(), 3,
                "Contract completed smoothly, though initial scheduling took a day.");
        recomputeAgentRatings(agentKarim, agentNadia, agentOmar);

        // 9. Roommate Profiles, Lifestyle Tags & Conversations (with unread messages for tenant_youssef)
        long cityPrimary = cities.get(0);
        long citySecondary = cities.size() > 1 ? cities.get(1) : cityPrimary;
        long cityTertiary = cities.size() > 2 ? cities.get(2) : citySecondary;

        long profYoussef = ensureRoommateProfile(stats, tenantYoussef, cityPrimary, "6000.00", "9500.00", "EGP",
                today.plusDays(30), "Software engineer working hybrid, looking for a clean quiet flatshare.", true);
        ensureRoommateTags(stats, profYoussef, "NON_SMOKER", "TIDY", "QUIET", "WORK_FROM_HOME", "EARLY_BIRD");

        long profMariam = ensureRoommateProfile(stats, tenantMariam, cityPrimary, "6500.00", "10000.00", "EGP",
                today.plusDays(35), "Product designer, tidy, enjoys calm evenings and coffee.", true);
        ensureRoommateTags(stats, profMariam, "NON_SMOKER", "TIDY", "QUIET", "WORK_FROM_HOME");

        long profAli = ensureRoommateProfile(stats, tenantAli, cityPrimary, "5000.00", "8000.00", "EGP",
                today.plusDays(50), "Grad student, friendly and social on weekends.", true);
        ensureRoommateTags(stats, profAli, "NON_SMOKER", "SOCIAL", "NIGHT_OWL", "STUDIOUS");

        long profHana = ensureRoommateProfile(stats, tenantHana, cityTertiary, "4500.00", "7000.00", "EGP",
                today.plusDays(75), "Architect relocating to Alexandria, loves pets.", true);
        ensureRoommateTags(stats, profHana, "PET_FRIENDLY", "SOCIAL", "GUESTS_OK");

        // Paused profile (active = false -> excluded from Suggested Matches)
        long profZiad = ensureRoommateProfile(stats, tenantZiad, citySecondary, "5500.00", "9000.00", "EGP",
                today.plusDays(20), "Temporarily paused while finalizing work transfer.", false);
        ensureRoommateTags(stats, profZiad, "NON_SMOKER", "EARLY_BIRD");

        // 2 canonical roommate conversations with unread messages for tenant_youssef
        ensureConversation(stats, tenantYoussef, tenantMariam, now.minus(3, ChronoUnit.HOURS), List.of(
                Map.entry(tenantYoussef, "Hi Mariam! Saw our 90%+ match score for Cairo — are you still looking for next month?"),
                Map.entry(tenantMariam, "Hey Youssef! Yes, still looking around Maadi or New Cairo. Want to shortlist 2-bedroom flats?"),
                Map.entry(tenantMariam, "I found a sunlit one near Degla that fits both our budgets!")
        ), true);

        ensureConversation(stats, tenantYoussef, tenantAli, now.minus(1, ChronoUnit.DAYS), List.of(
                Map.entry(tenantAli, "Salam Youssef, saw your roommate profile! Would you be open to sharing near New Cairo?")
        ), true);

        // 10. Listing Moderation Reports & Audit Trail (2 OPEN, 1 REMOVED on ARCHIVED property, 1 DISMISSED)
        Long adminId = jdbc.queryForList(
                "SELECT id FROM users WHERE is_seeded_admin = TRUE LIMIT 1", Long.class)
                .stream().findFirst().orElse(ownerAhmed);

        long repOpen1 = ensureReport(stats, propPubStudio, tenantAli, "Photos appear outdated compared to recent compound renovations.", "OPEN");
        ensureModerationAudit(stats, "ListingReport", String.valueOf(repOpen1), null, "OPEN", "user:" + tenantAli, now.minus(1, ChronoUnit.DAYS));

        long repOpen2 = ensureReport(stats, propPubOffice, tenantHana, "Monthly rent currency might be listed in USD by mistake.", "OPEN");
        ensureModerationAudit(stats, "ListingReport", String.valueOf(repOpen2), null, "OPEN", "user:" + tenantHana, now.minus(12, ChronoUnit.HOURS));

        long repRemoved = ensureReport(stats, propArchived, tenantYoussef, "Duplicate listing with mismatched address details.", "REMOVED");
        ensureModerationAudit(stats, "ListingReport", String.valueOf(repRemoved), null, "OPEN", "user:" + tenantYoussef, now.minus(8, ChronoUnit.DAYS));
        ensureModerationAudit(stats, "Property", String.valueOf(propArchived), "PUBLISHED", "ARCHIVED", "user:" + adminId, now.minus(7, ChronoUnit.DAYS));
        ensureModerationAudit(stats, "ListingReport", String.valueOf(repRemoved), "OPEN", "REMOVED", "user:" + adminId, now.minus(7, ChronoUnit.DAYS));

        long repDismissed = ensureReport(stats, propPubKorba, tenantZiad, "Suspected duplicate posting, verified as distinct unit.", "DISMISSED");
        ensureModerationAudit(stats, "ListingReport", String.valueOf(repDismissed), null, "OPEN", "user:" + tenantZiad, now.minus(6, ChronoUnit.DAYS));
        ensureModerationAudit(stats, "ListingReport", String.valueOf(repDismissed), "OPEN", "DISMISSED", "user:" + adminId, now.minus(5, ChronoUnit.DAYS));

        log.info("DemoShowcaseSeeder completed: inserted {} record(s), skipped {} existing record(s).",
                stats.inserted, stats.skipped);
        if (stats.inserted > 0) {
            logDemoCheatSheet();
        }
    }

    private record ContractRef(long id, LocalDate startDate) {}

    private static final class SeedStats {
        int inserted;
        int skipped;

        void inserted() {
            inserted++;
        }

        void skipped() {
            skipped++;
        }
    }

    private static Instant dayHour(LocalDate today, long dayOffset, int hourUtc) {
        return today.plusDays(dayOffset).atTime(hourUtc, 0).toInstant(ZoneOffset.UTC);
    }

    private long ensureUser(SeedStats stats, String username, String email, String hash, String phone, String roleName) {
        List<Long> existing = jdbc.queryForList(
                "SELECT id FROM users WHERE username = ? OR email = ? ORDER BY id LIMIT 1",
                Long.class, username, email);
        long id;
        if (!existing.isEmpty()) {
            id = existing.getFirst();
            stats.skipped();
        } else {
            id = jdbc.queryForObject("""
                    INSERT INTO users (username, email, password_hash, phone, auth_provider, enabled, is_seeded_admin)
                    VALUES (?, ?, ?, ?, 'LOCAL', TRUE, FALSE)
                    RETURNING id
                    """, Long.class, username, email, hash, phone);
            stats.inserted();
        }
        jdbc.update("""
                INSERT INTO user_roles (user_id, role_id)
                SELECT ?, r.id FROM roles r WHERE r.name = ?
                ON CONFLICT (user_id, role_id) DO NOTHING
                """, id, roleName);
        return id;
    }

    private void ensureAgentProfile(SeedStats stats, long agentId) {
        int rows = jdbc.update("""
                INSERT INTO agent_profile (user_id, avg_rating, review_count)
                VALUES (?, NULL, 0)
                ON CONFLICT (user_id) DO NOTHING
                """, agentId);
        if (rows > 0) {
            stats.inserted();
        } else {
            stats.skipped();
        }
    }

    private long ensureProperty(SeedStats stats, long ownerId, Long agentId, String title, String desc, String purpose,
                                long typeId, long locationId, BigDecimal price, String currency,
                                int beds, int baths, BigDecimal areaSqm, String status) {
        List<Long> existing = jdbc.queryForList(
                "SELECT id FROM property WHERE owner_id = ? AND title = ? ORDER BY id LIMIT 1",
                Long.class, ownerId, title);
        if (!existing.isEmpty()) {
            stats.skipped();
            return existing.getFirst();
        }
        long id = jdbc.queryForObject("""
                INSERT INTO property (
                    owner_id, agent_id, title, description, purpose, property_type_id, location_id,
                    price, currency, bedrooms, bathrooms, area_sqm, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id
                """, Long.class, ownerId, agentId, title, desc, purpose, typeId, locationId,
                price, currency, beds, baths, areaSqm, status);
        stats.inserted();
        return id;
    }

    private void ensurePropertyAmenity(SeedStats stats, long propertyId, long amenityId) {
        int rows = jdbc.update(
                "INSERT INTO property_amenity (property_id, amenity_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
                propertyId, amenityId);
        if (rows > 0) {
            stats.inserted();
        } else {
            stats.skipped();
        }
    }

    private void ensurePropertyImage(SeedStats stats, long propertyId, String seedSlug, String title, String badge,
                                     int paletteIndex, int displayOrder, boolean primary) {
        String fullKey = DemoShowcaseImageGenerator.fullKey(seedSlug);
        Boolean exists = jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM property_image WHERE property_id = ? AND storage_path = ?)",
                Boolean.class, propertyId, fullKey);
        if (Boolean.TRUE.equals(exists)) {
            if (imageGenerator.isLocalStorage()) {
                imageGenerator.ensureImage(seedSlug, title, badge, paletteIndex);
            }
            stats.skipped();
            return;
        }
        DemoShowcaseImageGenerator.GeneratedImage img = imageGenerator.ensureImage(seedSlug, title, badge, paletteIndex);
        jdbc.update("""
                INSERT INTO property_image (
                    property_id, storage_path, thumbnail_path, mime_type, file_size, display_order, is_primary, archived
                ) VALUES (?, ?, ?, 'image/jpeg', ?, ?, ?, FALSE)
                """, propertyId, img.fullKey(), img.thumbKey(), img.fileSize(), displayOrder, primary);
        stats.inserted();
    }

    private void ensureOpenViewingSlot(SeedStats stats, long propertyId, long createdBy,
                                       int requiredOpenCount, Instant preferredStart) {
        Long openCount = jdbc.queryForObject("""
                SELECT COUNT(*) FROM viewing_slot s
                WHERE s.property_id = ?
                  AND s.created_by = ?
                  AND NOT EXISTS (SELECT 1 FROM viewing v WHERE v.slot_id = s.id)
                """, Long.class, propertyId, createdBy);
        if (openCount != null && openCount >= requiredOpenCount) {
            stats.skipped();
            return;
        }
        insertNonOverlappingViewingSlot(propertyId, createdBy, preferredStart);
        stats.inserted();
    }

    private long ensureBookedViewing(SeedStats stats, long propertyId, long slotCreatedBy, Instant preferredStart,
                                     long buyerId, String status, String notes) {
        List<Long> existing = jdbc.queryForList(
                "SELECT id FROM viewing WHERE property_id = ? AND buyer_id = ? AND notes = ? ORDER BY id LIMIT 1",
                Long.class, propertyId, buyerId, notes);
        if (!existing.isEmpty()) {
            stats.skipped();
            return existing.getFirst();
        }
        long slotId = insertNonOverlappingViewingSlot(propertyId, slotCreatedBy, preferredStart);
        stats.inserted();
        long viewingId = jdbc.queryForObject("""
                INSERT INTO viewing (slot_id, property_id, buyer_id, status, notes)
                VALUES (?, ?, ?, ?, ?)
                RETURNING id
                """, Long.class, slotId, propertyId, buyerId, status, notes);
        stats.inserted();
        return viewingId;
    }

    private long insertNonOverlappingViewingSlot(long propertyId, long createdBy, Instant preferredStart) {
        Instant candidateStart = preferredStart;
        for (int attempt = 0; attempt < 96; attempt++) {
            Instant candidateEnd = candidateStart.plus(1, ChronoUnit.HOURS);
            Boolean overlaps = jdbc.queryForObject("""
                    SELECT EXISTS (
                        SELECT 1 FROM viewing_slot
                        WHERE property_id = ?
                          AND tstzrange(start_time, end_time, '[)') && tstzrange(?, ?, '[)')
                    )
                    """, Boolean.class, propertyId, Timestamp.from(candidateStart), Timestamp.from(candidateEnd));
            if (!Boolean.TRUE.equals(overlaps)) {
                return jdbc.queryForObject("""
                        INSERT INTO viewing_slot (property_id, created_by, start_time, end_time)
                        VALUES (?, ?, ?, ?)
                        RETURNING id
                        """, Long.class, propertyId, createdBy, Timestamp.from(candidateStart), Timestamp.from(candidateEnd));
            }
            candidateStart = candidateStart.plus(1, ChronoUnit.HOURS);
        }
        throw new IllegalStateException("Could not find a non-overlapping viewing slot for property " + propertyId);
    }

    private long ensureOffer(SeedStats stats, long propertyId, long buyerId, BigDecimal amount, String currency,
                             String message, String status, Instant expiresAt) {
        List<Long> existing = jdbc.queryForList(
                "SELECT id FROM offer WHERE property_id = ? AND buyer_id = ? AND message = ? ORDER BY id LIMIT 1",
                Long.class, propertyId, buyerId, message);
        if (!existing.isEmpty()) {
            stats.skipped();
            return existing.getFirst();
        }
        if ("PENDING".equals(status) || "COUNTERED".equals(status)) {
            List<Long> active = jdbc.queryForList("""
                    SELECT id FROM offer
                    WHERE property_id = ? AND buyer_id = ?
                      AND status IN ('PENDING', 'COUNTERED')
                      AND archived = FALSE
                    ORDER BY id LIMIT 1
                    """, Long.class, propertyId, buyerId);
            if (!active.isEmpty()) {
                stats.skipped();
                return active.getFirst();
            }
        }
        long id = jdbc.queryForObject("""
                INSERT INTO offer (property_id, buyer_id, amount, currency, message, status, expires_at, archived)
                VALUES (?, ?, ?, ?, ?, ?, ?, FALSE)
                RETURNING id
                """, Long.class, propertyId, buyerId, amount, currency, message, status, Timestamp.from(expiresAt));
        stats.inserted();
        return id;
    }

    private ContractRef ensureContract(SeedStats stats, long offerId, long propertyId, long ownerId, long tenantId,
                                       LocalDate start, LocalDate end, BigDecimal rent, String currency, String status) {
        List<ContractRef> existing = jdbc.query(
                "SELECT id, start_date FROM contract WHERE offer_id = ? ORDER BY id LIMIT 1",
                (rs, rowNum) -> new ContractRef(rs.getLong("id"), rs.getDate("start_date").toLocalDate()),
                offerId);
        if (!existing.isEmpty()) {
            stats.skipped();
            return existing.getFirst();
        }
        long id = jdbc.queryForObject("""
                INSERT INTO contract (offer_id, property_id, owner_id, tenant_id, start_date, end_date, monthly_rent, currency, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id
                """, Long.class, offerId, propertyId, ownerId, tenantId, Date.valueOf(start), Date.valueOf(end),
                rent, currency, status);
        stats.inserted();
        return new ContractRef(id, start);
    }

    private void ensureMonthlyPayments(SeedStats stats, long contractId, LocalDate firstMonth,
                                       BigDecimal rent, String currency, Instant now) {
        for (int m = 0; m < 6; m++) {
            LocalDate periodStart = firstMonth.plusMonths(m);
            LocalDate periodEnd = periodStart.plusMonths(1).minusDays(1);
            LocalDate dueDate = periodStart.plusDays(4);
            String status;
            Timestamp paidAt = null;
            if (m < 2) {
                status = "PAID";
                paidAt = Timestamp.from(now.minus(65L - m * 30L, ChronoUnit.DAYS));
            } else if (m == 2) {
                status = "OVERDUE";
            } else {
                status = "PENDING";
            }
            int rows = jdbc.update("""
                    INSERT INTO payment (contract_id, period_start, period_end, due_date, amount, currency, status, paid_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT (contract_id, period_start) DO NOTHING
                    """, contractId, Date.valueOf(periodStart), Date.valueOf(periodEnd), Date.valueOf(dueDate),
                    rent, currency, status, paidAt);
            if (rows > 0) {
                stats.inserted();
            } else {
                stats.skipped();
            }
        }
    }

    private long ensureTicket(SeedStats stats, long propertyId, long contractId, long tenantId, Long staffId,
                              String category, String priority, String status,
                              String title, String description, String preferredVisit) {
        List<Long> existing = jdbc.queryForList("""
                SELECT id FROM maintenance_ticket
                WHERE property_id = ? AND contract_id = ? AND tenant_id = ? AND title = ?
                ORDER BY id LIMIT 1
                """, Long.class, propertyId, contractId, tenantId, title);
        if (!existing.isEmpty()) {
            stats.skipped();
            return existing.getFirst();
        }
        long id = jdbc.queryForObject("""
                INSERT INTO maintenance_ticket (
                    property_id, contract_id, tenant_id, assigned_staff_id,
                    category, priority, status, title, description, preferred_visit_time
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id
                """, Long.class, propertyId, contractId, tenantId, staffId,
                category, priority, status, title, description, preferredVisit);
        stats.inserted();
        return id;
    }

    private void ensureTicketHistory(SeedStats stats, long ticketId, String prev, String next,
                                     Long staffId, String changedBy, Instant at) {
        Boolean exists = jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM maintenance_ticket_history
                    WHERE ticket_id = ?
                      AND previous_status IS NOT DISTINCT FROM ?
                      AND new_status = ?
                )
                """, Boolean.class, ticketId, prev, next);
        if (Boolean.TRUE.equals(exists)) {
            stats.skipped();
            return;
        }
        jdbc.update("""
                INSERT INTO maintenance_ticket_history (ticket_id, previous_status, new_status, assigned_staff_id, changed_by, occurred_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """, ticketId, prev, next, staffId, changedBy, Timestamp.from(at));
        stats.inserted();
    }

    private void ensureLead(SeedStats stats, long propertyId, Long visitorId, String status) {
        Boolean exists = jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM lead
                    WHERE property_id = ?
                      AND interested_user_id IS NOT DISTINCT FROM ?
                      AND channel = 'WHATSAPP'
                )
                """, Boolean.class, propertyId, visitorId);
        if (Boolean.TRUE.equals(exists)) {
            stats.skipped();
            return;
        }
        jdbc.update("""
                INSERT INTO lead (property_id, interested_user_id, channel, status)
                VALUES (?, ?, 'WHATSAPP', ?)
                """, propertyId, visitorId, status);
        stats.inserted();
    }

    private void ensureReview(SeedStats stats, long reviewerId, long agentId, Long viewingId, Long contractId,
                              int rating, String comment) {
        Boolean exists = viewingId != null
                ? jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM review WHERE viewing_id = ?)", Boolean.class, viewingId)
                : jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM review WHERE contract_id = ?)", Boolean.class, contractId);
        if (Boolean.TRUE.equals(exists)) {
            stats.skipped();
            return;
        }
        jdbc.update("""
                INSERT INTO review (reviewer_id, agent_id, viewing_id, contract_id, rating, comment)
                VALUES (?, ?, ?, ?, ?, ?)
                """, reviewerId, agentId, viewingId, contractId, rating, comment);
        stats.inserted();
    }

    private void recomputeAgentRatings(long... agentIds) {
        for (long agentId : agentIds) {
            jdbc.update("""
                    UPDATE agent_profile
                    SET avg_rating = (SELECT ROUND(AVG(rating)::numeric, 2) FROM review WHERE agent_id = ?),
                        review_count = (SELECT COUNT(*) FROM review WHERE agent_id = ?)
                    WHERE user_id = ?
                    """, agentId, agentId, agentId);
        }
    }

    private long ensureRoommateProfile(SeedStats stats, long tenantId, long cityId, String min, String max,
                                       String currency, LocalDate moveIn, String bio, boolean active) {
        List<Long> existing = jdbc.queryForList(
                "SELECT id FROM roommate_profile WHERE tenant_id = ? LIMIT 1",
                Long.class, tenantId);
        if (!existing.isEmpty()) {
            stats.skipped();
            return existing.getFirst();
        }
        long id = jdbc.queryForObject("""
                INSERT INTO roommate_profile (tenant_id, city_id, budget_min, budget_max, budget_currency, move_in_date, bio, active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id
                """, Long.class, tenantId, cityId, new BigDecimal(min), new BigDecimal(max), currency,
                Date.valueOf(moveIn), bio, active);
        stats.inserted();
        return id;
    }

    private void ensureRoommateTags(SeedStats stats, long profileId, String... tags) {
        for (String tag : tags) {
            int rows = jdbc.update(
                    "INSERT INTO roommate_profile_tag (profile_id, tag) VALUES (?, ?) ON CONFLICT DO NOTHING",
                    profileId, tag);
            if (rows > 0) {
                stats.inserted();
            } else {
                stats.skipped();
            }
        }
    }

    private void ensureConversation(SeedStats stats, long userA, long userB, Instant firstMsgAt,
                                    List<Map.Entry<Long, String>> messages, boolean leaveUnreadForUserA) {
        long low = Math.min(userA, userB);
        long high = Math.max(userA, userB);
        List<Long> existing = jdbc.queryForList(
                "SELECT id FROM roommate_conversation WHERE participant_low_id = ? AND participant_high_id = ? LIMIT 1",
                Long.class, low, high);
        boolean convoCreated = false;
        long convoId;
        if (!existing.isEmpty()) {
            convoId = existing.getFirst();
            stats.skipped();
        } else {
            convoId = jdbc.queryForObject("""
                    INSERT INTO roommate_conversation (participant_low_id, participant_high_id, last_message_at)
                    VALUES (?, ?, ?)
                    RETURNING id
                    """, Long.class, low, high, Timestamp.from(firstMsgAt));
            convoCreated = true;
            stats.inserted();
        }

        Long firstMsgId = null;
        Long lastMsgId = null;
        Instant lastAt = firstMsgAt;
        boolean insertedAnyMessage = false;
        for (int i = 0; i < messages.size(); i++) {
            Map.Entry<Long, String> entry = messages.get(i);
            lastAt = firstMsgAt.plus(i * 15L, ChronoUnit.MINUTES);
            List<Long> existingMsg = jdbc.queryForList("""
                    SELECT id FROM roommate_message
                    WHERE conversation_id = ? AND sender_id = ? AND body = ?
                    ORDER BY id LIMIT 1
                    """, Long.class, convoId, entry.getKey(), entry.getValue());
            long msgId;
            if (!existingMsg.isEmpty()) {
                msgId = existingMsg.getFirst();
                stats.skipped();
            } else {
                msgId = jdbc.queryForObject("""
                        INSERT INTO roommate_message (conversation_id, sender_id, body, sent_at)
                        VALUES (?, ?, ?, ?)
                        RETURNING id
                        """, Long.class, convoId, entry.getKey(), entry.getValue(), Timestamp.from(lastAt));
                insertedAnyMessage = true;
                stats.inserted();
            }
            if (firstMsgId == null) {
                firstMsgId = msgId;
            }
            lastMsgId = msgId;
        }

        if (convoCreated) {
            // Leave latest incoming messages unread for userA while marking userB caught up
            Long lowRead = (userA == low && leaveUnreadForUserA) ? (messages.size() > 1 ? firstMsgId : null) : lastMsgId;
            Long highRead = (userA == high && leaveUnreadForUserA) ? (messages.size() > 1 ? firstMsgId : null) : lastMsgId;
            jdbc.update("""
                    UPDATE roommate_conversation
                    SET last_message_at = ?, last_read_low_message_id = ?, last_read_high_message_id = ?
                    WHERE id = ?
                    """, Timestamp.from(lastAt), lowRead, highRead, convoId);
        } else if (insertedAnyMessage) {
            jdbc.update("""
                    UPDATE roommate_conversation
                    SET last_message_at = GREATEST(last_message_at, ?)
                    WHERE id = ?
                    """, Timestamp.from(lastAt), convoId);
        }
    }

    private long ensureReport(SeedStats stats, long propertyId, long reporterId, String reason, String status) {
        List<Long> existing = jdbc.queryForList(
                "SELECT id FROM listing_report WHERE property_id = ? AND reporter_id = ? AND reason = ? ORDER BY id LIMIT 1",
                Long.class, propertyId, reporterId, reason);
        if (!existing.isEmpty()) {
            stats.skipped();
            return existing.getFirst();
        }
        if ("OPEN".equals(status)) {
            List<Long> existingOpen = jdbc.queryForList("""
                    SELECT id FROM listing_report
                    WHERE property_id = ? AND reporter_id = ? AND status = 'OPEN'
                    ORDER BY id LIMIT 1
                    """, Long.class, propertyId, reporterId);
            if (!existingOpen.isEmpty()) {
                stats.skipped();
                return existingOpen.getFirst();
            }
        }
        long id = jdbc.queryForObject("""
                INSERT INTO listing_report (property_id, reporter_id, reason, status)
                VALUES (?, ?, ?, ?)
                RETURNING id
                """, Long.class, propertyId, reporterId, reason, status);
        stats.inserted();
        return id;
    }

    private void ensureModerationAudit(SeedStats stats, String entityType, String entityId, String prev, String next,
                                       String changedBy, Instant at) {
        Boolean exists = jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM moderation_audit
                    WHERE entity_type = ?
                      AND entity_id = ?
                      AND previous_status IS NOT DISTINCT FROM ?
                      AND new_status = ?
                )
                """, Boolean.class, entityType, entityId, prev, next);
        if (Boolean.TRUE.equals(exists)) {
            stats.skipped();
            return;
        }
        jdbc.update("""
                INSERT INTO moderation_audit (entity_type, entity_id, previous_status, new_status, changed_by, occurred_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """, entityType, entityId, prev, next, changedBy, Timestamp.from(at));
        stats.inserted();
    }

    private static void logDemoCheatSheet() {
        log.info("""
                ================ SAKAN SHOWCASE ACCOUNTS (Password: Password123!) ================
                  OWNERS            : owner_ahmed, owner_salma
                  AGENTS            : agent_karim (4.8+★), agent_nadia, agent_omar
                  BUYER / TENANTS   : tenant_youssef (active lease, unreviewed viewing, unread msgs),
                                      tenant_mariam, tenant_ali, tenant_hana, tenant_ziad (paused)
                  MAINTENANCE STAFF : staff_hassan, staff_khaled
                  ADMIN             : configured via ADMIN_USERNAME / ADMIN_PASSWORD (never logged)
                ==================================================================================
                """);
    }
}
