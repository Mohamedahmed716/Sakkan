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
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Rich, interconnected {@code dev}-only data seeder covering all 10 Sakan modules:
 * users (all 5 roles), showcase properties with real generated JPEG images, viewing slots &
 * appointments, offers, rental contracts & monthly payment schedules, maintenance tickets &
 * history, WhatsApp leads, agent reviews & directory ratings, roommate profiles & messaging,
 * and listing moderation reports.
 */
@Component
@Profile("dev")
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
        Boolean alreadySeeded = jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM users WHERE username = ?)",
                Boolean.class,
                MARKER_USERNAME);
        if (Boolean.TRUE.equals(alreadySeeded)) {
            log.info("Demo showcase dataset already seeded (marker '{}' found); skipping.", MARKER_USERNAME);
            return;
        }

        String hash = passwordEncoder.encode(DEMO_PASSWORD);
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        LocalDate today = LocalDate.now(ZoneOffset.UTC);

        // 1. Users (all 5 roles; seeded ADMIN left untouched and never owns demo listings)
        long ownerAhmed = insertUser("owner_ahmed", "ahmed.mansour@sakan.demo", hash, "+201001112201", "OWNER");
        long ownerSalma = insertUser("owner_salma", "salma.elsayed@sakan.demo", hash, "+201001112202", "OWNER");

        long agentKarim = insertUser("agent_karim", "karim.nabil@sakan.demo", hash, "+201001112203", "AGENT");
        long agentNadia = insertUser("agent_nadia", "nadia.hassan@sakan.demo", hash, "+201001112204", "AGENT");
        long agentOmar = insertUser("agent_omar", "omar.tarek@sakan.demo", hash, "+201001112205", "AGENT");
        ensureAgentProfile(agentKarim);
        ensureAgentProfile(agentNadia);
        ensureAgentProfile(agentOmar);

        long tenantYoussef = insertUser("tenant_youssef", "youssef.adel@sakan.demo", hash, "+201001112206", "BUYER_TENANT");
        long tenantMariam = insertUser("tenant_mariam", "mariam.tarek@sakan.demo", hash, "+201001112207", "BUYER_TENANT");
        long tenantAli = insertUser("tenant_ali", "ali.mostafa@sakan.demo", hash, "+201001112208", "BUYER_TENANT");
        long tenantHana = insertUser("tenant_hana", "hana.samir@sakan.demo", hash, "+201001112209", "BUYER_TENANT");
        long tenantZiad = insertUser("tenant_ziad", "ziad.kamal@sakan.demo", hash, "+201001112210", "BUYER_TENANT");

        long staffHassan = insertUser("staff_hassan", "hassan.tech@sakan.demo", hash, "+201001112211", "MAINTENANCE_STAFF");
        long staffKhaled = insertUser("staff_khaled", "khaled.tech@sakan.demo", hash, "+201001112212", "MAINTENANCE_STAFF");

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
            long propId = insertProperty(
                    s.ownerId(), s.agentId(), s.title(), s.desc(), s.purpose(),
                    typeId, locId, new BigDecimal(s.price()), s.currency(),
                    s.beds(), s.baths(), new BigDecimal(s.area()), s.status());
            propertyIds.add(propId);

            // Link 3 realistic amenities per property
            for (int a = 0; a < Math.min(3, amenities.size()); a++) {
                long amenityId = amenities.get((i + a) % amenities.size());
                jdbc.update(
                        "INSERT INTO property_amenity (property_id, amenity_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
                        propId, amenityId);
            }

            // Generate 2 real JPEG images + thumbnails on disk for every non-archived listing
            if (!"ARCHIVED".equals(s.status())) {
                DemoShowcaseImageGenerator.GeneratedImage primary = imageGenerator.ensureImage(
                        s.slug() + "-1", s.title(), s.purpose() + " • " + s.currency(), s.typeIdx());
                insertPropertyImage(propId, primary, 0, true);

                DemoShowcaseImageGenerator.GeneratedImage secondary = imageGenerator.ensureImage(
                        s.slug() + "-2", s.title() + " (Interior)", s.beds() + " BD • " + s.area() + " sqm",
                        s.typeIdx() + 2);
                insertPropertyImage(propId, secondary, 1, false);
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
        insertViewingSlot(propPubMaadi, ownerAhmed, now.plus(2, ChronoUnit.DAYS), now.plus(2, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        insertViewingSlot(propPubMaadi, ownerAhmed, now.plus(3, ChronoUnit.DAYS), now.plus(3, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        insertViewingSlot(propPubVilla, ownerSalma, now.plus(2, ChronoUnit.DAYS), now.plus(2, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        insertViewingSlot(propPubZamalek, agentKarim, now.plus(4, ChronoUnit.DAYS), now.plus(4, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));

        // Booked slots & viewings across REQUESTED, CONFIRMED, COMPLETED (reviewed + unreviewed), CANCELLED
        long slotReq1 = insertViewingSlot(propPubMaadi, agentKarim, now.plus(5, ChronoUnit.DAYS), now.plus(5, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        insertViewing(slotReq1, propPubMaadi, tenantYoussef, "REQUESTED", "Looking forward to checking the balcony sunlight.");

        long slotReq2 = insertViewingSlot(propPubVilla, agentNadia, now.plus(5, ChronoUnit.DAYS), now.plus(5, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        insertViewing(slotReq2, propPubVilla, tenantMariam, "REQUESTED", "Interested in garden size and parking.");

        long slotConf1 = insertViewingSlot(propPubZamalek, agentKarim, now.plus(6, ChronoUnit.DAYS), now.plus(6, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        insertViewing(slotConf1, propPubZamalek, tenantYoussef, "CONFIRMED", "Confirmed afternoon tour.");

        long slotConf2 = insertViewingSlot(propPubOffice, agentOmar, now.plus(6, ChronoUnit.DAYS), now.plus(6, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        insertViewing(slotConf2, propPubOffice, tenantAli, "CONFIRMED", "Checking floor plan for team.");

        // Past COMPLETED viewings on agent-managed properties
        long slotCompKarimReviewed = insertViewingSlot(propPubKorba, agentKarim, now.minus(12, ChronoUnit.DAYS), now.minus(12, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        long viewingCompKarimReviewed = insertViewing(slotCompKarimReviewed, propPubKorba, tenantMariam, "COMPLETED", "Great tour of Korba apartment.");

        long slotCompNadiaReviewed = insertViewingSlot(propPubTownhouse, agentNadia, now.minus(10, ChronoUnit.DAYS), now.minus(10, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        long viewingCompNadiaReviewed = insertViewing(slotCompNadiaReviewed, propPubTownhouse, tenantAli, "COMPLETED", "Very informative walkthrough.");

        long slotCompOmarReviewed = insertViewingSlot(propPubAlex, agentOmar, now.minus(9, ChronoUnit.DAYS), now.minus(9, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        long viewingCompOmarReviewed = insertViewing(slotCompOmarReviewed, propPubAlex, tenantHana, "COMPLETED", "Helpful viewing in Alexandria.");

        // Unreviewed COMPLETED viewing for tenant_youssef with agent_karim -> triggers "Rate this agent" in My Viewings!
        long slotCompUnreviewed = insertViewingSlot(propPubMaadi, agentKarim, now.minus(5, ChronoUnit.DAYS), now.minus(5, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        insertViewing(slotCompUnreviewed, propPubMaadi, tenantYoussef, "COMPLETED", "Completed tour — ready to rate agent_karim!");

        // CANCELLED viewing
        long slotCancelled = insertViewingSlot(propPubStudio, ownerSalma, now.plus(7, ChronoUnit.DAYS), now.plus(7, ChronoUnit.DAYS).plus(1, ChronoUnit.HOURS));
        insertViewing(slotCancelled, propPubStudio, tenantHana, "CANCELLED", "Rescheduling for next week.");

        // 4. Offers across every status
        insertOffer(propPubMaadi, tenantYoussef, new BigDecimal("23000.00"), "EGP",
                "Offering 23,000 EGP/month for a 12-month lease.", "PENDING", now.plus(6, ChronoUnit.DAYS));
        insertOffer(propPubStudio, tenantMariam, new BigDecimal("13000.00"), "EGP",
                "Countered by owner at 13,000 EGP/month.", "COUNTERED", now.plus(5, ChronoUnit.DAYS));

        long offerAccRent1 = insertOffer(propRentedYoussef, tenantYoussef, new BigDecimal("18000.00"), "EGP",
                "Accepted 12-month rental offer.", "ACCEPTED", now.minus(60, ChronoUnit.DAYS));
        long offerAccRent2 = insertOffer(propRentedMariam, tenantMariam, new BigDecimal("22000.00"), "EGP",
                "Accepted garden apartment rental offer.", "ACCEPTED", now.minus(55, ChronoUnit.DAYS));
        long offerAccRent3 = insertOffer(propRentedAli, tenantAli, new BigDecimal("15000.00"), "EGP",
                "Accepted Alexandria rental offer.", "ACCEPTED", now.minus(50, ChronoUnit.DAYS));

        insertOffer(propSoldVilla, tenantHana, new BigDecimal("16200000.00"), "EGP",
                "Accepted full cash purchase offer.", "ACCEPTED", now.minus(30, ChronoUnit.DAYS));
        insertOffer(propSoldDuplex, tenantYoussef, new BigDecimal("310000.00"), "USD",
                "Accepted USD sale offer.", "ACCEPTED", now.minus(25, ChronoUnit.DAYS));

        insertOffer(propPubVilla, tenantAli, new BigDecimal("16500000.00"), "EGP",
                "Below owner reserve price.", "REJECTED", now.minus(15, ChronoUnit.DAYS));
        insertOffer(propPubTownhouse, tenantHana, new BigDecimal("10400000.00"), "EGP",
                "Expired prior to owner response.", "EXPIRED", now.minus(10, ChronoUnit.DAYS));

        // 5. Rental Contracts (3 ACTIVE) & Monthly Payment Schedules (PAID + OVERDUE + PENDING)
        long contractYoussef = insertContract(offerAccRent1, propRentedYoussef, ownerAhmed, tenantYoussef,
                today.minusMonths(3).withDayOfMonth(1), today.plusMonths(9).withDayOfMonth(1),
                new BigDecimal("18000.00"), "EGP", "ACTIVE");
        seedMonthlyPayments(contractYoussef, today.minusMonths(3).withDayOfMonth(1), new BigDecimal("18000.00"), "EGP", now);

        long contractMariam = insertContract(offerAccRent2, propRentedMariam, ownerSalma, tenantMariam,
                today.minusMonths(3).withDayOfMonth(1), today.plusMonths(9).withDayOfMonth(1),
                new BigDecimal("22000.00"), "EGP", "ACTIVE");
        seedMonthlyPayments(contractMariam, today.minusMonths(3).withDayOfMonth(1), new BigDecimal("22000.00"), "EGP", now);

        long contractAli = insertContract(offerAccRent3, propRentedAli, ownerAhmed, tenantAli,
                today.minusMonths(3).withDayOfMonth(1), today.plusMonths(9).withDayOfMonth(1),
                new BigDecimal("15000.00"), "EGP", "ACTIVE");
        seedMonthlyPayments(contractAli, today.minusMonths(3).withDayOfMonth(1), new BigDecimal("15000.00"), "EGP", now);

        // 6. Maintenance Tickets & History (OPEN, ASSIGNED, IN_PROGRESS, RESOLVED)
        long tOpen = insertTicket(propRentedYoussef, contractYoussef, tenantYoussef, null,
                "PLUMBING", "URGENT", "OPEN", "Kitchen sink pipe leak",
                "Water dripping under the kitchen sink cabinet whenever the faucet runs.", "Weekdays after 5 PM");
        insertTicketHistory(tOpen, null, "OPEN", null, "user:" + tenantYoussef, now.minus(2, ChronoUnit.DAYS));

        long tAssigned = insertTicket(propRentedMariam, contractMariam, tenantMariam, staffHassan,
                "HVAC", "HIGH", "ASSIGNED", "Master bedroom AC not cooling",
                "AC blows warm air and displays error E3 after 10 minutes.", "Saturday morning 10 AM");
        insertTicketHistory(tAssigned, null, "OPEN", null, "user:" + tenantMariam, now.minus(4, ChronoUnit.DAYS));
        insertTicketHistory(tAssigned, "OPEN", "ASSIGNED", staffHassan, "user:" + ownerSalma, now.minus(3, ChronoUnit.DAYS));

        long tInProgress = insertTicket(propRentedAli, contractAli, tenantAli, staffKhaled,
                "ELECTRICAL", "MEDIUM", "IN_PROGRESS", "Balcony light switch sparks",
                "Switch flickers and needs replacement before evening use.", "Any afternoon");
        insertTicketHistory(tInProgress, null, "OPEN", null, "user:" + tenantAli, now.minus(6, ChronoUnit.DAYS));
        insertTicketHistory(tInProgress, "OPEN", "ASSIGNED", staffKhaled, "user:" + ownerAhmed, now.minus(5, ChronoUnit.DAYS));
        insertTicketHistory(tInProgress, "ASSIGNED", "IN_PROGRESS", staffKhaled, "user:" + staffKhaled, now.minus(4, ChronoUnit.DAYS));

        long tResolved = insertTicket(propRentedYoussef, contractYoussef, tenantYoussef, staffHassan,
                "APPLIANCE", "LOW", "RESOLVED", "Water heater thermostat calibration",
                "Hot water temperature fluctuated; thermostat was replaced and tested.", "Flexible");
        insertTicketHistory(tResolved, null, "OPEN", null, "user:" + tenantYoussef, now.minus(15, ChronoUnit.DAYS));
        insertTicketHistory(tResolved, "OPEN", "ASSIGNED", staffHassan, "user:" + ownerAhmed, now.minus(14, ChronoUnit.DAYS));
        insertTicketHistory(tResolved, "ASSIGNED", "IN_PROGRESS", staffHassan, "user:" + staffHassan, now.minus(13, ChronoUnit.DAYS));
        insertTicketHistory(tResolved, "IN_PROGRESS", "RESOLVED", staffHassan, "user:" + staffHassan, now.minus(12, ChronoUnit.DAYS));

        // 7. WhatsApp Leads (NEW, CONTACTED, CLOSED)
        insertLead(propPubMaadi, tenantYoussef, "NEW");
        insertLead(propPubVilla, tenantMariam, "NEW");
        insertLead(propPubZamalek, tenantAli, "CONTACTED");
        insertLead(propPubKorba, tenantHana, "CONTACTED");
        insertLead(propPubStudio, tenantZiad, "CLOSED");

        // 8. Agent Reviews (strictly XOR viewing_id / contract_id) + exact agent_profile ratings
        insertReview(tenantMariam, agentKarim, viewingCompKarimReviewed, null, 5,
                "Karim was punctual, transparent about service fees, and super responsive.");
        insertReview(tenantYoussef, agentKarim, null, contractYoussef, 5,
                "Smooth contract signing and clear handover checklist.");
        insertReview(tenantAli, agentNadia, viewingCompNadiaReviewed, null, 4,
                "Nadia knew every detail of the Fifth Settlement compound.");
        insertReview(tenantMariam, agentNadia, null, contractMariam, 5,
                "Excellent follow-through from viewing to move-in.");
        insertReview(tenantHana, agentOmar, viewingCompOmarReviewed, null, 4,
                "Good market knowledge in Alexandria.");
        insertReview(tenantAli, agentOmar, null, contractAli, 3,
                "Contract completed smoothly, though initial scheduling took a day.");
        recomputeAgentRatings(agentKarim, agentNadia, agentOmar);

        // 9. Roommate Profiles, Lifestyle Tags & Conversations (with unread messages for tenant_youssef)
        long cityPrimary = cities.get(0);
        long citySecondary = cities.size() > 1 ? cities.get(1) : cityPrimary;
        long cityTertiary = cities.size() > 2 ? cities.get(2) : citySecondary;

        long profYoussef = insertRoommateProfile(tenantYoussef, cityPrimary, "6000.00", "9500.00", "EGP",
                today.plusDays(30), "Software engineer working hybrid, looking for a clean quiet flatshare.", true);
        insertRoommateTags(profYoussef, "NON_SMOKER", "TIDY", "QUIET", "WORK_FROM_HOME", "EARLY_BIRD");

        long profMariam = insertRoommateProfile(tenantMariam, cityPrimary, "6500.00", "10000.00", "EGP",
                today.plusDays(35), "Product designer, tidy, enjoys calm evenings and coffee.", true);
        insertRoommateTags(profMariam, "NON_SMOKER", "TIDY", "QUIET", "WORK_FROM_HOME");

        long profAli = insertRoommateProfile(tenantAli, cityPrimary, "5000.00", "8000.00", "EGP",
                today.plusDays(50), "Grad student, friendly and social on weekends.", true);
        insertRoommateTags(profAli, "NON_SMOKER", "SOCIAL", "NIGHT_OWL", "STUDIOUS");

        long profHana = insertRoommateProfile(tenantHana, cityTertiary, "4500.00", "7000.00", "EGP",
                today.plusDays(75), "Architect relocating to Alexandria, loves pets.", true);
        insertRoommateTags(profHana, "PET_FRIENDLY", "SOCIAL", "GUESTS_OK");

        // Paused profile (active = false -> excluded from Suggested Matches)
        long profZiad = insertRoommateProfile(tenantZiad, citySecondary, "5500.00", "9000.00", "EGP",
                today.plusDays(20), "Temporarily paused while finalizing work transfer.", false);
        insertRoommateTags(profZiad, "NON_SMOKER", "EARLY_BIRD");

        // 2 canonical roommate conversations with unread messages for tenant_youssef
        seedConversation(tenantYoussef, tenantMariam, now.minus(3, ChronoUnit.HOURS), List.of(
                Map.entry(tenantYoussef, "Hi Mariam! Saw our 90%+ match score for Cairo — are you still looking for next month?"),
                Map.entry(tenantMariam, "Hey Youssef! Yes, still looking around Maadi or New Cairo. Want to shortlist 2-bedroom flats?"),
                Map.entry(tenantMariam, "I found a sunlit one near Degla that fits both our budgets!")
        ), true);

        seedConversation(tenantYoussef, tenantAli, now.minus(1, ChronoUnit.DAYS), List.of(
                Map.entry(tenantAli, "Salam Youssef, saw your roommate profile! Would you be open to sharing near New Cairo?")
        ), true);

        // 10. Listing Moderation Reports & Audit Trail (2 OPEN, 1 REMOVED on ARCHIVED property, 1 DISMISSED)
        Long adminId = jdbc.queryForList(
                "SELECT id FROM users WHERE is_seeded_admin = TRUE LIMIT 1", Long.class)
                .stream().findFirst().orElse(ownerAhmed);

        long repOpen1 = insertReport(propPubStudio, tenantAli, "Photos appear outdated compared to recent compound renovations.", "OPEN");
        insertModerationAudit("ListingReport", String.valueOf(repOpen1), null, "OPEN", "user:" + tenantAli, now.minus(1, ChronoUnit.DAYS));

        long repOpen2 = insertReport(propPubOffice, tenantHana, "Monthly rent currency might be listed in USD by mistake.", "OPEN");
        insertModerationAudit("ListingReport", String.valueOf(repOpen2), null, "OPEN", "user:" + tenantHana, now.minus(12, ChronoUnit.HOURS));

        long repRemoved = insertReport(propArchived, tenantYoussef, "Duplicate listing with mismatched address details.", "REMOVED");
        insertModerationAudit("ListingReport", String.valueOf(repRemoved), null, "OPEN", "user:" + tenantYoussef, now.minus(8, ChronoUnit.DAYS));
        insertModerationAudit("Property", String.valueOf(propArchived), "PUBLISHED", "ARCHIVED", "user:" + adminId, now.minus(7, ChronoUnit.DAYS));
        insertModerationAudit("ListingReport", String.valueOf(repRemoved), "OPEN", "REMOVED", "user:" + adminId, now.minus(7, ChronoUnit.DAYS));

        long repDismissed = insertReport(propPubKorba, tenantZiad, "Suspected duplicate posting, verified as distinct unit.", "DISMISSED");
        insertModerationAudit("ListingReport", String.valueOf(repDismissed), null, "OPEN", "user:" + tenantZiad, now.minus(6, ChronoUnit.DAYS));
        insertModerationAudit("ListingReport", String.valueOf(repDismissed), "OPEN", "DISMISSED", "user:" + adminId, now.minus(5, ChronoUnit.DAYS));

        logDemoCheatSheet();
    }

    private long insertUser(String username, String email, String hash, String phone, String roleName) {
        Long id = jdbc.queryForObject("""
                INSERT INTO users (username, email, password_hash, phone, auth_provider, enabled, is_seeded_admin)
                VALUES (?, ?, ?, ?, 'LOCAL', TRUE, FALSE)
                RETURNING id
                """, Long.class, username, email, hash, phone);
        jdbc.update("""
                INSERT INTO user_roles (user_id, role_id)
                SELECT ?, r.id FROM roles r WHERE r.name = ?
                ON CONFLICT (user_id, role_id) DO NOTHING
                """, id, roleName);
        return id;
    }

    private void ensureAgentProfile(long agentId) {
        jdbc.update("""
                INSERT INTO agent_profile (user_id, avg_rating, review_count)
                VALUES (?, NULL, 0)
                ON CONFLICT (user_id) DO NOTHING
                """, agentId);
    }

    private long insertProperty(long ownerId, Long agentId, String title, String desc, String purpose,
                                long typeId, long locationId, BigDecimal price, String currency,
                                int beds, int baths, BigDecimal areaSqm, String status) {
        return jdbc.queryForObject("""
                INSERT INTO property (
                    owner_id, agent_id, title, description, purpose, property_type_id, location_id,
                    price, currency, bedrooms, bathrooms, area_sqm, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id
                """, Long.class, ownerId, agentId, title, desc, purpose, typeId, locationId,
                price, currency, beds, baths, areaSqm, status);
    }

    private void insertPropertyImage(long propertyId, DemoShowcaseImageGenerator.GeneratedImage img,
                                     int displayOrder, boolean primary) {
        jdbc.update("""
                INSERT INTO property_image (
                    property_id, storage_path, thumbnail_path, mime_type, file_size, display_order, is_primary, archived
                ) VALUES (?, ?, ?, 'image/jpeg', ?, ?, ?, FALSE)
                """, propertyId, img.fullKey(), img.thumbKey(), img.fileSize(), displayOrder, primary);
    }

    private long insertViewingSlot(long propertyId, long createdBy, Instant start, Instant end) {
        return jdbc.queryForObject("""
                INSERT INTO viewing_slot (property_id, created_by, start_time, end_time)
                VALUES (?, ?, ?, ?)
                RETURNING id
                """, Long.class, propertyId, createdBy, Timestamp.from(start), Timestamp.from(end));
    }

    private long insertViewing(long slotId, long propertyId, long buyerId, String status, String notes) {
        return jdbc.queryForObject("""
                INSERT INTO viewing (slot_id, property_id, buyer_id, status, notes)
                VALUES (?, ?, ?, ?, ?)
                RETURNING id
                """, Long.class, slotId, propertyId, buyerId, status, notes);
    }

    private long insertOffer(long propertyId, long buyerId, BigDecimal amount, String currency,
                             String message, String status, Instant expiresAt) {
        return jdbc.queryForObject("""
                INSERT INTO offer (property_id, buyer_id, amount, currency, message, status, expires_at, archived)
                VALUES (?, ?, ?, ?, ?, ?, ?, FALSE)
                RETURNING id
                """, Long.class, propertyId, buyerId, amount, currency, message, status, Timestamp.from(expiresAt));
    }

    private long insertContract(long offerId, long propertyId, long ownerId, long tenantId,
                                LocalDate start, LocalDate end, BigDecimal rent, String currency, String status) {
        return jdbc.queryForObject("""
                INSERT INTO contract (offer_id, property_id, owner_id, tenant_id, start_date, end_date, monthly_rent, currency, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id
                """, Long.class, offerId, propertyId, ownerId, tenantId, Date.valueOf(start), Date.valueOf(end),
                rent, currency, status);
    }

    private void seedMonthlyPayments(long contractId, LocalDate firstMonth, BigDecimal rent, String currency, Instant now) {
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
            jdbc.update("""
                    INSERT INTO payment (contract_id, period_start, period_end, due_date, amount, currency, status, paid_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """, contractId, Date.valueOf(periodStart), Date.valueOf(periodEnd), Date.valueOf(dueDate),
                    rent, currency, status, paidAt);
        }
    }

    private long insertTicket(long propertyId, long contractId, long tenantId, Long staffId,
                              String category, String priority, String status,
                              String title, String description, String preferredVisit) {
        return jdbc.queryForObject("""
                INSERT INTO maintenance_ticket (
                    property_id, contract_id, tenant_id, assigned_staff_id,
                    category, priority, status, title, description, preferred_visit_time
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id
                """, Long.class, propertyId, contractId, tenantId, staffId,
                category, priority, status, title, description, preferredVisit);
    }

    private void insertTicketHistory(long ticketId, String prev, String next, Long staffId, String changedBy, Instant at) {
        jdbc.update("""
                INSERT INTO maintenance_ticket_history (ticket_id, previous_status, new_status, assigned_staff_id, changed_by, occurred_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """, ticketId, prev, next, staffId, changedBy, Timestamp.from(at));
    }

    private void insertLead(long propertyId, Long visitorId, String status) {
        jdbc.update("""
                INSERT INTO lead (property_id, interested_user_id, channel, status)
                VALUES (?, ?, 'WHATSAPP', ?)
                """, propertyId, visitorId, status);
    }

    private void insertReview(long reviewerId, long agentId, Long viewingId, Long contractId, int rating, String comment) {
        jdbc.update("""
                INSERT INTO review (reviewer_id, agent_id, viewing_id, contract_id, rating, comment)
                VALUES (?, ?, ?, ?, ?, ?)
                """, reviewerId, agentId, viewingId, contractId, rating, comment);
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

    private long insertRoommateProfile(long tenantId, long cityId, String min, String max, String currency,
                                       LocalDate moveIn, String bio, boolean active) {
        return jdbc.queryForObject("""
                INSERT INTO roommate_profile (tenant_id, city_id, budget_min, budget_max, budget_currency, move_in_date, bio, active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id
                """, Long.class, tenantId, cityId, new BigDecimal(min), new BigDecimal(max), currency,
                Date.valueOf(moveIn), bio, active);
    }

    private void insertRoommateTags(long profileId, String... tags) {
        for (String tag : tags) {
            jdbc.update("INSERT INTO roommate_profile_tag (profile_id, tag) VALUES (?, ?) ON CONFLICT DO NOTHING",
                    profileId, tag);
        }
    }

    private void seedConversation(long userA, long userB, Instant firstMsgAt,
                                  List<Map.Entry<Long, String>> messages, boolean leaveUnreadForUserA) {
        long low = Math.min(userA, userB);
        long high = Math.max(userA, userB);
        long convoId = jdbc.queryForObject("""
                INSERT INTO roommate_conversation (participant_low_id, participant_high_id, last_message_at)
                VALUES (?, ?, ?)
                RETURNING id
                """, Long.class, low, high, Timestamp.from(firstMsgAt));

        Long firstMsgId = null;
        Long lastMsgId = null;
        Instant lastAt = firstMsgAt;
        for (int i = 0; i < messages.size(); i++) {
            Map.Entry<Long, String> entry = messages.get(i);
            lastAt = firstMsgAt.plus(i * 15L, ChronoUnit.MINUTES);
            long msgId = jdbc.queryForObject("""
                    INSERT INTO roommate_message (conversation_id, sender_id, body, sent_at)
                    VALUES (?, ?, ?, ?)
                    RETURNING id
                    """, Long.class, convoId, entry.getKey(), entry.getValue(), Timestamp.from(lastAt));
            if (firstMsgId == null) {
                firstMsgId = msgId;
            }
            lastMsgId = msgId;
        }

        // Leave latest incoming messages unread for userA while marking userB caught up
        Long lowRead = (userA == low && leaveUnreadForUserA) ? (messages.size() > 1 ? firstMsgId : null) : lastMsgId;
        Long highRead = (userA == high && leaveUnreadForUserA) ? (messages.size() > 1 ? firstMsgId : null) : lastMsgId;
        jdbc.update("""
                UPDATE roommate_conversation
                SET last_message_at = ?, last_read_low_message_id = ?, last_read_high_message_id = ?
                WHERE id = ?
                """, Timestamp.from(lastAt), lowRead, highRead, convoId);
    }

    private long insertReport(long propertyId, long reporterId, String reason, String status) {
        return jdbc.queryForObject("""
                INSERT INTO listing_report (property_id, reporter_id, reason, status)
                VALUES (?, ?, ?, ?)
                RETURNING id
                """, Long.class, propertyId, reporterId, reason, status);
    }

    private void insertModerationAudit(String entityType, String entityId, String prev, String next,
                                       String changedBy, Instant at) {
        jdbc.update("""
                INSERT INTO moderation_audit (entity_type, entity_id, previous_status, new_status, changed_by, occurred_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """, entityType, entityId, prev, next, changedBy, Timestamp.from(at));
    }

    private static void logDemoCheatSheet() {
        log.info("""
                ================ SAKAN DEV DEMO ACCOUNTS (Password: Password123!) ================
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
