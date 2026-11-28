package com.marketgrid.user.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@ConditionalOnProperty(name = "marketgrid.storage.type", havingValue = "local", matchIfMissing = true)
public class LocalImageStorageService implements ImageStorageService {

    private static final long MAX_FILE_SIZE_BYTES = 5L * 1024L * 1024L;
    private static final Set<String> ALLOWED_MIME_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/png", "image/webp"
    );
    private static final Pattern SAFE_FILENAME_PATTERN =
            Pattern.compile("^[a-zA-Z0-9_-]+\\.(jpg|jpeg|png|webp)$");
    private static final String PUBLIC_PREFIX = "/users/profile/images/";

    private final Path uploadRoot;

    public LocalImageStorageService(
            @Value("${marketgrid.storage.local.upload-dir:uploads/user-profiles}") String uploadDir
    ) {
        this.uploadRoot = Paths.get(uploadDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.uploadRoot);
        } catch (IOException e) {
            throw new IllegalStateException("Could not initialize user image upload directory", e);
        }
    }

    @Override
    public StoredImageResult storeProfileImage(MultipartFile file, Long ownerId) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select an image file to upload.");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new IllegalArgumentException("Image file exceeds the 5 MB size limit.");
        }

        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        if (!ALLOWED_MIME_TYPES.contains(contentType)) {
            throw new IllegalArgumentException("Only JPG, JPEG, PNG, and WebP images are allowed.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new IllegalArgumentException("Could not read uploaded image bytes.");
        }

        String extension = detectAndVerifyImageExtension(bytes);
        String filename = "user-" + ownerId + "-" + UUID.randomUUID() + extension;

        Path destination = this.uploadRoot.resolve(filename).normalize();
        if (!destination.startsWith(this.uploadRoot)) {
            throw new SecurityException("Invalid upload path detected.");
        }

        try {
            Files.write(destination, bytes);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to store uploaded image.", e);
        }

        return new StoredImageResult(filename, PUBLIC_PREFIX + filename);
    }

    @Override
    public LoadedImageResource loadProfileImage(String filename) {
        if (filename == null || !SAFE_FILENAME_PATTERN.matcher(filename).matches()) {
            throw new IllegalArgumentException("Invalid image filename.");
        }

        Path filePath = this.uploadRoot.resolve(filename).normalize();
        if (!filePath.startsWith(this.uploadRoot) || !Files.exists(filePath) || !Files.isRegularFile(filePath)) {
            throw new IllegalArgumentException("Profile image not found.");
        }

        try {
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new IllegalArgumentException("Profile image is not readable.");
            }
            return new LoadedImageResource(resource, resolveContentType(filename));
        } catch (IOException e) {
            throw new IllegalStateException("Failed to load profile image.", e);
        }
    }

    @Override
    public void deleteByPublicUrl(String publicUrl) {
        if (publicUrl == null || !publicUrl.startsWith(PUBLIC_PREFIX)) {
            return;
        }
        String filename = publicUrl.substring(PUBLIC_PREFIX.length());
        if (!SAFE_FILENAME_PATTERN.matcher(filename).matches()) {
            return;
        }
        Path target = this.uploadRoot.resolve(filename).normalize();
        if (!target.startsWith(this.uploadRoot)) {
            return;
        }
        try {
            Files.deleteIfExists(target);
        } catch (IOException ignored) {
            // Best-effort cleanup of obsolete files
        }
    }

    private static String detectAndVerifyImageExtension(byte[] bytes) {
        if (bytes.length < 12) {
            throw new IllegalArgumentException("Invalid or corrupted image file.");
        }

        // PNG signature: 89 50 4E 47 0D 0A 1A 0A
        if ((bytes[0] & 0xFF) == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47
                && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A) {
            verifyImageDecodable(bytes);
            return ".png";
        }

        // JPEG signature: FF D8 FF
        if ((bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF) {
            verifyImageDecodable(bytes);
            return ".jpg";
        }

        // WebP signature: "RIFF" .... "WEBP" "VP8"
        if (bytes.length >= 20
                && "RIFF".equals(new String(bytes, 0, 4, StandardCharsets.US_ASCII))
                && "WEBP".equals(new String(bytes, 8, 4, StandardCharsets.US_ASCII))
                && "VP8".equals(new String(bytes, 12, 3, StandardCharsets.US_ASCII))) {
            return ".webp";
        }

        throw new IllegalArgumentException("File content does not match a valid JPG, PNG, or WebP image.");
    }

    private static void verifyImageDecodable(byte[] bytes) {
        try {
            BufferedImage image = ImageIO.read(new ByteArrayInputStream(bytes));
            if (image == null || image.getWidth() <= 0 || image.getHeight() <= 0) {
                throw new IllegalArgumentException("Uploaded file is not a valid readable image.");
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("Uploaded file could not be decoded as an image.");
        }
    }

    private static String resolveContentType(String filename) {
        String lower = filename.toLowerCase();
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".webp")) return "image/webp";
        return "image/jpeg";
    }
}
