package hr.mrodek.apps.bela_turniri.services;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link StorageService#opaquePngAsJpeg}: a PNG without transparency may be
 * stored as JPEG (a pasted poster is 10-20x smaller that way); one with any
 * see-through pixel must stay a PNG.
 */
class StorageOpaquePngTest {

    @TempDir Path dir;

    /** Photographic-ish content: noise, which PNG cannot compress. */
    private Path png(int type, int w, int h, boolean punchHole) throws Exception {
        BufferedImage img = new BufferedImage(w, h, type);
        Random rnd = new Random(7);
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                img.setRGB(x, y, 0xFF000000 | rnd.nextInt(0x1000000));
            }
        }
        if (punchHole) img.setRGB(w / 2, h / 2, 0x80FFFFFF);
        Path file = dir.resolve("p-" + type + "-" + punchHole + ".png");
        ImageIO.write(img, "png", file.toFile());
        return file;
    }

    private static boolean isJpeg(byte[] b) {
        return b.length > 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8;
    }

    @Test
    void rgbPngBecomesASmallerJpeg() throws Exception {
        Path file = png(BufferedImage.TYPE_INT_RGB, 400, 300, false);

        byte[] jpeg = StorageService.opaquePngAsJpeg(file, 1600);

        assertNotNull(jpeg);
        assertTrue(isJpeg(jpeg), "not a JPEG");
        assertTrue(jpeg.length < Files.size(file), "JPEG is not smaller than the noisy PNG");
        BufferedImage back = ImageIO.read(new ByteArrayInputStream(jpeg));
        assertEquals(400, back.getWidth(), "must not be upscaled or shrunk below maxDim");
        assertEquals(300, back.getHeight());
    }

    @Test
    void argbPngWithEveryPixelOpaqueIsConvertedToo() throws Exception {
        byte[] jpeg = StorageService.opaquePngAsJpeg(png(BufferedImage.TYPE_INT_ARGB, 200, 200, false), 1600);

        assertNotNull(jpeg, "an alpha channel that is 255 everywhere is still opaque");
        assertTrue(isJpeg(jpeg));
    }

    @Test
    void oneTranslucentPixelKeepsThePng() throws Exception {
        assertNull(StorageService.opaquePngAsJpeg(png(BufferedImage.TYPE_INT_ARGB, 200, 200, true), 1600));
    }

    @Test
    void largerThanMaxDimIsScaledDown() throws Exception {
        byte[] jpeg = StorageService.opaquePngAsJpeg(png(BufferedImage.TYPE_INT_RGB, 800, 400, false), 200);

        BufferedImage back = ImageIO.read(new ByteArrayInputStream(jpeg));
        assertEquals(200, back.getWidth());
        assertEquals(100, back.getHeight());
    }

    @Test
    void unreadableFileIsNotAnError() throws Exception {
        Path junk = dir.resolve("junk.png");
        Files.write(junk, new byte[] { 1, 2, 3, 4 });

        assertNull(StorageService.opaquePngAsJpeg(junk, 1600));
    }
}
