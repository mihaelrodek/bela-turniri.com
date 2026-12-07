package hr.mrodek.apps.bela_turniri.services;

import io.quarkus.cache.CacheKey;
import io.quarkus.cache.CacheResult;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import javax.imageio.ImageIO;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.Ellipse2D;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Renders the results of a tournament — the top three pairs — as a picture
 * (2026-12-06, owner). Two layouts of the same card:
 *
 * <ul>
 *   <li>{@link #renderShareCached} — 1200×630, the Open Graph image a shared
 *       link unfurls with once the tournament has a podium;</li>
 *   <li>{@link #renderDownloadCached} — 1080×1350 portrait with the
 *       tournament's QR code, the file behind the "Preuzmi" button, sized for
 *       a WhatsApp / Instagram post.</li>
 * </ul>
 *
 * <p>The card carries NO words of its own — places are numbered medals, not
 * "1. mjesto" — so one render serves all four UI languages. When the
 * tournament has a poster, the link preview draws it blurred behind the
 * results (2026-12-07); the download keeps the plain brand background. Everything else
 * (headless AWT, the logical sans-serif font, the brand ramp, the cache on a
 * proxied bean method) follows {@link ShareImageRenderer}; read its javadoc
 * for the reasons.
 */
@ApplicationScoped
public class ResultsImageRenderer {

    public static final int SHARE_WIDTH = ShareImageRenderer.WIDTH;
    public static final int SHARE_HEIGHT = ShareImageRenderer.HEIGHT;
    public static final int DOWNLOAD_WIDTH = 1080;
    public static final int DOWNLOAD_HEIGHT = 1350;

    private static final Color BG_TOP = new Color(0x0a, 0x4f, 0x20);
    private static final Color BG_BOTTOM = new Color(0x05, 0x2b, 0x12);
    private static final Color ACCENT_BAR = new Color(0x2f, 0x8f, 0x52);
    private static final Color META_COLOR = new Color(0xd5, 0xec, 0xdc);
    private static final Color ROW_FILL = new Color(255, 255, 255, 26);
    private static final Color ROW_FILL_FIRST = new Color(255, 255, 255, 46);
    private static final Color MEDAL_TEXT = new Color(0x1f, 0x1a, 0x0c);

    /**
     * Veil over the blurred poster: near-black so the poster keeps its own
     * colours, heavier towards the rows. Blur and veil are tuned so the
     * artwork stays recognisable while white text keeps its contrast.
     */
    private static final Color POSTER_VEIL_TOP = new Color(0x04, 0x10, 0x08, 120);
    private static final Color POSTER_VEIL_BOTTOM = new Color(0x04, 0x10, 0x08, 175);
    private static final int BLUR_SCALE = 4;
    private static final int BLUR_RADIUS = 2;
    private static final int BLUR_PASSES = 3;

    /** Gold, silver, bronze — the same three metals as the SPA's podium. */
    private static final Color[] MEDALS = {
            new Color(0xE5, 0xB8, 0x2E), new Color(0xC3, 0xC9, 0xD1), new Color(0xC9, 0x85, 0x4A),
    };

    private static final DateTimeFormatter HR_DATE =
            DateTimeFormatter.ofPattern("d. MMMM yyyy.", Locale.forLanguageTag("hr-HR"))
                    .withZone(ZoneId.of("Europe/Zagreb"));

    @Inject QrCodeRenderer qr;

    public ResultsImageRenderer() {
        System.setProperty("java.awt.headless", "true");
    }

    /** True when there is at least one place to show. */
    public static boolean hasPodium(String first, String second, String third) {
        return notBlank(first) || notBlank(second) || notBlank(third);
    }

    /**
     * @param posterKey identifies the poster's bytes (resource id + etag), or
     *                  "" without one — part of the cache key, because a
     *                  replaced poster changes the picture
     * @param poster    the tournament's poster (PNG/JPEG bytes) to blur into
     *                  the background, or null for the plain brand gradient
     */
    @CacheResult(cacheName = "results-image")
    public byte[] renderShareCached(@CacheKey Long tournamentId, @CacheKey String updatedAtStamp,
                                    @CacheKey String posterKey,
                                    String name, OffsetDateTime startAt, String location,
                                    String first, String second, String third, byte[] poster) {
        return toPng(renderShare(name, startAt, location, first, second, third, decode(poster)));
    }

    /** {@code layout} only keeps this entry apart from the share card's in the shared cache. */
    @CacheResult(cacheName = "results-image")
    public byte[] renderDownloadCached(@CacheKey Long tournamentId, @CacheKey String updatedAtStamp,
                                       @CacheKey String layout,
                                       String name, OffsetDateTime startAt, String location,
                                       String first, String second, String third, String url) {
        return toPng(renderDownload(name, startAt, location, first, second, third, url));
    }

    /* ───────────────────────── 1200×630 link preview ───────────────────────── */

    BufferedImage renderShare(String name, OffsetDateTime startAt, String location,
                              String first, String second, String third, BufferedImage poster) {
        int w = SHARE_WIDTH, h = SHARE_HEIGHT, pad = 56;
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        try {
            hints(g);
            if (poster != null) {
                posterBackground(g, poster, w, h);
            } else {
                background(g, w, h);
            }
            header(g, pad, 40, 64, 26);

            int titleBottom = title(g, title(name), pad, 40 + 64 + 28, w - 2 * pad,
                    new int[]{52, 46, 40, 34}, 2, false);
            int metaBottom = meta(g, startAt, location, pad, titleBottom + 8, w - 2 * pad, 26, false);

            // Whatever is left under the meta line is shared by the rows.
            int top = metaBottom + 22;
            int bottom = h - 8 - 32;
            int gap = 12;
            int rowH = Math.min(92, (bottom - top - 2 * gap) / 3);
            places(g, first, second, third, pad, top, w - 2 * pad, rowH, gap);
        } finally {
            g.dispose();
        }
        return img;
    }

    /* ───────────────────────── 1080×1350 download ───────────────────────── */

    BufferedImage renderDownload(String name, OffsetDateTime startAt, String location,
                                 String first, String second, String third, String url) {
        int w = DOWNLOAD_WIDTH, h = DOWNLOAD_HEIGHT, pad = 72;
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        try {
            hints(g);
            background(g, w, h);
            header(g, pad, 64, 84, 32);

            int titleBottom = title(g, title(name), pad, 64 + 84 + 56, w - 2 * pad,
                    new int[]{72, 64, 56, 48, 42}, 3, true);
            int metaBottom = meta(g, startAt, location, pad, titleBottom + 14, w - 2 * pad, 32, true);

            // QR tile pinned to the bottom; the rows take the space between.
            int qrTile = 300;
            int qrY = h - 8 - 64 - qrTile;
            int top = metaBottom + 44;
            int gap = 20;
            int rowH = Math.min(132, (qrY - 48 - top - 2 * gap) / 3);
            places(g, first, second, third, pad, top, w - 2 * pad, rowH, gap);

            qrTile(g, url, (w - qrTile) / 2, qrY, qrTile);
        } finally {
            g.dispose();
        }
        return img;
    }

    /* ───────────────────────── shared pieces ───────────────────────── */

    private static void hints(Graphics2D g) {
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON);
    }

    private static void background(Graphics2D g, int w, int h) {
        g.setPaint(new GradientPaint(0, 0, BG_TOP, w, h, BG_BOTTOM));
        g.fillRect(0, 0, w, h);
        g.setColor(ACCENT_BAR);
        g.fillRect(0, h - 8, w, 8);
    }

    /**
     * The tournament's own poster, blurred until it is only colour and mood,
     * under a dark veil that keeps the white text readable on any artwork
     * (2026-12-07, owner: a finished tournament unfurls as its poster with
     * the winners on top). Scaled to cover the card, centre-cropped.
     */
    private static void posterBackground(Graphics2D g, BufferedImage poster, int w, int h) {
        // Blur on a reduced copy: the downscale is most of the blur and makes the
        // box passes cheap; bicubic upscaling smooths what is left.
        int sw = w / BLUR_SCALE, sh = h / BLUR_SCALE;
        BufferedImage small = new BufferedImage(sw, sh, BufferedImage.TYPE_INT_RGB);
        Graphics2D sg = small.createGraphics();
        try {
            sg.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            sg.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            // A transparent PNG poster would otherwise blur into black.
            sg.setColor(BG_BOTTOM);
            sg.fillRect(0, 0, sw, sh);
            double scale = Math.max(sw / (double) poster.getWidth(), sh / (double) poster.getHeight());
            int dw = (int) Math.ceil(poster.getWidth() * scale);
            int dh = (int) Math.ceil(poster.getHeight() * scale);
            // Thumbnailator-style stepwise halving is not needed at this
            // target size: every detail is about to be blurred away anyway.
            sg.drawImage(poster, (sw - dw) / 2, (sh - dh) / 2, dw, dh, null);
        } finally {
            sg.dispose();
        }
        int[] px = small.getRGB(0, 0, sw, sh, null, 0, sw);
        for (int pass = 0; pass < BLUR_PASSES; pass++) {
            px = boxBlur(px, sw, sh, BLUR_RADIUS);
        }
        small.setRGB(0, 0, sw, sh, px, 0, sw);
        g.drawImage(small, 0, 0, w, h, null);

        g.setPaint(new GradientPaint(0, 0, POSTER_VEIL_TOP, 0, h, POSTER_VEIL_BOTTOM));
        g.fillRect(0, 0, w, h);
        g.setColor(ACCENT_BAR);
        g.fillRect(0, h - 8, w, 8);
    }

    /** One separable box blur pass over packed RGB pixels; edges repeat the border pixel. */
    static int[] boxBlur(int[] src, int w, int h, int radius) {
        int[] tmp = new int[src.length];
        int[] out = new int[src.length];
        blurLines(src, tmp, w, h, radius, true);
        blurLines(tmp, out, w, h, radius, false);
        return out;
    }

    private static void blurLines(int[] src, int[] dst, int w, int h, int radius, boolean horizontal) {
        int lines = horizontal ? h : w;
        int len = horizontal ? w : h;
        int window = 2 * radius + 1;
        for (int line = 0; line < lines; line++) {
            int r = 0, gr = 0, b = 0;
            for (int k = -radius; k <= radius; k++) {
                int c = src[index(line, clamp(k, len), w, horizontal)];
                r += (c >> 16) & 0xff;
                gr += (c >> 8) & 0xff;
                b += c & 0xff;
            }
            for (int i = 0; i < len; i++) {
                dst[index(line, i, w, horizontal)] =
                        0xff000000 | ((r / window) << 16) | ((gr / window) << 8) | (b / window);
                int leaving = src[index(line, clamp(i - radius, len), w, horizontal)];
                int entering = src[index(line, clamp(i + radius + 1, len), w, horizontal)];
                r += ((entering >> 16) & 0xff) - ((leaving >> 16) & 0xff);
                gr += ((entering >> 8) & 0xff) - ((leaving >> 8) & 0xff);
                b += (entering & 0xff) - (leaving & 0xff);
            }
        }
    }

    private static int index(int line, int i, int w, boolean horizontal) {
        return horizontal ? line * w + i : i * w + line;
    }

    private static int clamp(int i, int len) {
        return i < 0 ? 0 : Math.min(i, len - 1);
    }

    /** The poster as an image, or null when there is none or ImageIO cannot read it. */
    private static BufferedImage decode(byte[] poster) {
        if (poster == null || poster.length == 0) return null;
        try {
            return ImageIO.read(new ByteArrayInputStream(poster));
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }

    private static void header(Graphics2D g, int x, int y, int logoSize, int fontSize) {
        try {
            BufferedImage logo = ShareImageRenderer.loadLogo();
            java.awt.Shape oldClip = g.getClip();
            double arc = logoSize * 0.28;
            g.setClip(new RoundRectangle2D.Double(x, y, logoSize, logoSize, arc, arc));
            g.drawImage(logo, x, y, logoSize, logoSize, null);
            g.setClip(oldClip);
        } catch (IOException | RuntimeException e) {
            // The wordmark alone still brands the card.
        }
        g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, fontSize));
        g.setColor(Color.WHITE);
        FontMetrics fm = g.getFontMetrics();
        g.drawString("bela·turniri.com", x + logoSize + 20, y + (logoSize + fm.getAscent() - fm.getDescent()) / 2);
    }

    /** @return y just below the last title line */
    private static int title(Graphics2D g, String name, int x, int top, int maxWidth,
                             int[] sizes, int maxLines, boolean centred) {
        Font font = null;
        List<String> lines = null;
        for (int size : sizes) {
            font = new Font(Font.SANS_SERIF, Font.BOLD, size);
            lines = ShareImageRenderer.wrap(g.getFontMetrics(font), name, maxWidth, maxLines + 1);
            if (lines.size() <= maxLines) break;
        }
        FontMetrics fm = g.getFontMetrics(font);
        if (lines.size() > maxLines) {
            lines = new ArrayList<>(lines.subList(0, maxLines));
            lines.set(maxLines - 1, ShareImageRenderer.ellipsize(fm, lines.get(maxLines - 1) + "…", maxWidth));
        }
        g.setFont(font);
        g.setColor(Color.WHITE);
        int y = top + fm.getAscent();
        for (String line : lines) {
            int lx = centred ? x + (maxWidth - fm.stringWidth(line)) / 2 : x;
            g.drawString(line, lx, y);
            y += fm.getHeight();
        }
        return y - fm.getAscent();
    }

    /** One line: "6. prosinca 2026. • Lonja". @return y just below it (unchanged when empty). */
    private static int meta(Graphics2D g, OffsetDateTime startAt, String location, int x, int top,
                            int maxWidth, int fontSize, boolean centred) {
        StringBuilder sb = new StringBuilder();
        if (startAt != null) sb.append(HR_DATE.format(startAt));
        if (notBlank(location)) {
            if (!sb.isEmpty()) sb.append("  •  ");
            sb.append(location.trim());
        }
        if (sb.isEmpty()) return top;
        g.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, fontSize));
        g.setColor(META_COLOR);
        FontMetrics fm = g.getFontMetrics();
        String line = ShareImageRenderer.ellipsize(fm, sb.toString(), maxWidth);
        int lx = centred ? x + (maxWidth - fm.stringWidth(line)) / 2 : x;
        g.drawString(line, lx, top + fm.getAscent());
        return top + fm.getHeight();
    }

    /** The three place rows; a place without a name leaves its slot empty. */
    private static void places(Graphics2D g, String first, String second, String third,
                               int x, int top, int width, int rowH, int gap) {
        String[] names = {first, second, third};
        int y = top;
        for (int i = 0; i < names.length; i++) {
            if (notBlank(names[i])) {
                placeRow(g, i, names[i].trim(), x, y, width, rowH);
            }
            y += rowH + gap;
        }
    }

    private static void placeRow(Graphics2D g, int place, String name, int x, int y, int width, int rowH) {
        double arc = rowH * 0.36;
        g.setColor(place == 0 ? ROW_FILL_FIRST : ROW_FILL);
        g.fill(new RoundRectangle2D.Double(x, y, width, rowH, arc, arc));
        if (place == 0) {
            g.setColor(MEDALS[0]);
            g.setStroke(new BasicStroke(Math.max(2f, rowH / 40f)));
            g.draw(new RoundRectangle2D.Double(x + 1, y + 1, width - 2, rowH - 2, arc, arc));
        }

        // Medal: a filled disc with the place number.
        int inset = Math.round(rowH * 0.16f);
        int d = rowH - 2 * inset;
        int mx = x + inset;
        g.setColor(MEDALS[place]);
        g.fill(new Ellipse2D.Double(mx, y + inset, d, d));
        Font numFont = new Font(Font.SANS_SERIF, Font.BOLD, Math.round(d * 0.56f));
        g.setFont(numFont);
        g.setColor(MEDAL_TEXT);
        FontMetrics nfm = g.getFontMetrics();
        String num = String.valueOf(place + 1);
        g.drawString(num, mx + (d - nfm.stringWidth(num)) / 2f,
                y + inset + (d + nfm.getAscent() - nfm.getDescent()) / 2f);

        Font nameFont = new Font(Font.SANS_SERIF, Font.BOLD, Math.round(rowH * (place == 0 ? 0.42f : 0.38f)));
        g.setFont(nameFont);
        g.setColor(Color.WHITE);
        FontMetrics fm = g.getFontMetrics();
        int tx = mx + d + Math.round(rowH * 0.24f);
        int maxText = x + width - inset - tx;
        g.drawString(ShareImageRenderer.ellipsize(fm, name, maxText), tx,
                y + (rowH + fm.getAscent() - fm.getDescent()) / 2f);
    }

    /** White rounded tile with the tournament's QR code inside. */
    private void qrTile(Graphics2D g, String url, int x, int y, int size) {
        try {
            BufferedImage code = ImageIO.read(new ByteArrayInputStream(qr.renderCached(url, QrCodeRenderer.DEFAULT_SIZE)));
            g.setColor(Color.WHITE);
            double arc = size * 0.12;
            g.fill(new RoundRectangle2D.Double(x, y, size, size, arc, arc));
            int inset = Math.round(size * 0.05f);
            g.drawImage(code, x + inset, y + inset, size - 2 * inset, size - 2 * inset, null);
        } catch (IOException | RuntimeException e) {
            // A card without the code is still a usable results picture.
        }
    }

    private static byte[] toPng(BufferedImage img) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(img, "png", out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new RuntimeException("Failed to render results image", e);
        }
    }

    private static String title(String name) {
        return notBlank(name) ? name.trim() : "Bela turnir";
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
