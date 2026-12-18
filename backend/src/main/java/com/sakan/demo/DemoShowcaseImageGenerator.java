package com.sakan.demo;

import java.awt.Color;
import java.awt.Font;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Generates lightweight, valid architectural gradient JPEG showcase images and thumbnails
 * directly into the configured local uploads root for the {@code dev} profile.
 */
@Component
@Profile("dev")
public class DemoShowcaseImageGenerator {

    private static final Logger log = LoggerFactory.getLogger(DemoShowcaseImageGenerator.class);

    public record GeneratedImage(String fullKey, String thumbKey, long fileSize) {}

    private static final Color[][] PALETTES = {
            {new Color(16, 185, 129), new Color(6, 78, 59)},    // Emerald — Apartment
            {new Color(30, 64, 175), new Color(15, 23, 42)},    // Navy — Villa
            {new Color(99, 102, 241), new Color(30, 27, 75)},   // Indigo — Duplex
            {new Color(234, 88, 12), new Color(124, 45, 18)},   // Terracotta — Studio
            {new Color(13, 148, 136), new Color(19, 78, 74)},   // Teal — Townhouse
            {new Color(71, 85, 105), new Color(15, 23, 42)}     // Slate — Office
    };

    private final Path root;

    public DemoShowcaseImageGenerator(@Value("${app.images.root:./uploads}") String root) {
        this.root = Path.of(root).toAbsolutePath().normalize();
    }

    public GeneratedImage ensureImage(String seedSlug, String title, String badge, int paletteIndex) {
        UUID uuid = UUID.nameUUIDFromBytes(seedSlug.getBytes(StandardCharsets.UTF_8));
        String fullKey = uuid + "-full.jpg";
        String thumbKey = uuid + "-thumb.jpg";
        Path fullPath = root.resolve(fullKey).normalize();
        Path thumbPath = root.resolve(thumbKey).normalize();

        try {
            Files.createDirectories(root);
            if (Files.exists(fullPath) && Files.exists(thumbPath)) {
                return new GeneratedImage(fullKey, thumbKey, Files.size(fullPath));
            }
            Color[] colors = PALETTES[Math.abs(paletteIndex) % PALETTES.length];
            byte[] fullBytes = renderCard(960, 640, title, badge, colors[0], colors[1]);
            byte[] thumbBytes = renderCard(480, 320, title, badge, colors[0], colors[1]);
            Files.write(fullPath, fullBytes);
            Files.write(thumbPath, thumbBytes);
            return new GeneratedImage(fullKey, thumbKey, fullBytes.length);
        } catch (IOException ex) {
            log.warn("Could not write demo showcase image {}: {}", seedSlug, ex.getMessage());
            return new GeneratedImage(fullKey, thumbKey, 1024L);
        }
    }

    private static byte[] renderCard(int width, int height, String title, String badge, Color start, Color end)
            throws IOException {
        BufferedImage img = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);

            g.setPaint(new GradientPaint(0, 0, start, width, height, end));
            g.fillRect(0, 0, width, height);

            // Subtle architectural silhouette accent
            g.setColor(new Color(255, 255, 255, 28));
            int bW = width / 7;
            g.fillRoundRect(width - bW * 3, height / 3, bW, height, 12, 12);
            g.fillRoundRect(width - bW * 2 + 12, height / 5, bW, height, 12, 12);
            g.fillRoundRect(width - bW + 24, height / 2, bW, height, 12, 12);

            // Top badge pill
            int pad = width / 18;
            g.setColor(new Color(255, 255, 255, 45));
            g.fillRoundRect(pad, pad, Math.min(width / 2, Math.max(140, badge.length() * (width / 65) + 32)),
                    height / 11, 20, 20);
            g.setColor(Color.WHITE);
            g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, Math.max(13, width / 42)));
            g.drawString(badge, pad + 14, pad + (height / 16));

            // Title text
            g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, Math.max(18, width / 26)));
            String trimmed = title.length() > 38 ? title.substring(0, 35) + "..." : title;
            g.drawString(trimmed, pad, height - pad * 2);

            // Brand footer
            g.setColor(new Color(255, 255, 255, 200));
            g.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, Math.max(12, width / 52)));
            g.drawString("SAKAN • Verified Showcase Listing", pad, height - pad);
        } finally {
            g.dispose();
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "jpg", out);
        return out.toByteArray();
    }
}
