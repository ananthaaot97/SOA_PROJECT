package com.marketgrid.vendor.controller;

import com.marketgrid.vendor.config.JwtUtil;
import com.marketgrid.vendor.entity.Vendor;
import com.marketgrid.vendor.repository.VendorRepository;
import com.marketgrid.vendor.service.VendorService;
import com.marketgrid.vendor.storage.ImageStorageService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/vendors")
public class VendorController {

    private final VendorService vendorService;
    private final VendorRepository vendorRepository;
    private final JwtUtil jwtUtil;
    private final ImageStorageService imageStorageService;

    public VendorController(
            VendorService vendorService,
            VendorRepository vendorRepository,
            JwtUtil jwtUtil,
            ImageStorageService imageStorageService
    ) {
        this.vendorService = vendorService;
        this.vendorRepository = vendorRepository;
        this.jwtUtil = jwtUtil;
        this.imageStorageService = imageStorageService;
    }

    private String requireVendorEmail(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            throw new SecurityException("No valid token found");
        }
        String token = header.substring(7);
        String role = jwtUtil.getRoleFromToken(token);
        if (!"VENDOR".equalsIgnoreCase(role)) {
            throw new IllegalStateException("Vendor role required");
        }
        return jwtUtil.getEmailFromToken(token);
    }

    // Helper: extract authenticated email from Authorization header
    private String getAuthenticatedEmail(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            return jwtUtil.getEmailFromToken(header.substring(7));
        }
        throw new RuntimeException("No valid token found");
    }

    // Helper: find the authenticated vendor's own vendor record by email
    // Returns their vendor ID which is the true ownership identity
    private Long getAuthenticatedVendorId(String email) {
        return vendorRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("No vendor profile found for this account"))
                .getId();
    }

    @GetMapping
    public ResponseEntity<?> getAllVendors(HttpServletRequest request) {
        try {
            String header = request.getHeader("Authorization");
            if (header == null || !header.startsWith("Bearer ")) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No valid token found"));
            }
            String token = header.substring(7);
            String role = jwtUtil.getRoleFromToken(token);
            
            if (!"ADMIN".equalsIgnoreCase(role)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }
            return ResponseEntity.ok(vendorService.getAllVendors());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @PostMapping
    public ResponseEntity<?> createVendor(@RequestBody Vendor vendor, HttpServletRequest request) {
        try {
            String email = requireVendorEmail(request);
            // Lock the email to the authenticated user's email
            vendor.setEmail(email);
            Vendor saved = vendorService.createVendor(vendor);
            return ResponseEntity.ok(saved);
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getVendor(@PathVariable Long id, HttpServletRequest request) {
        try {
            String email = getAuthenticatedEmail(request);

            // Get the authenticated vendor's own vendor ID
            Long myVendorId = getAuthenticatedVendorId(email);

            // Ownership check: authenticated vendor's ID must match the requested ID
            if (!myVendorId.equals(id)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }

            Vendor vendor = vendorService.getVendorById(id);
            return ResponseEntity.ok(vendor);
        } catch (RuntimeException e) {
            if ("Access denied".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/by-email")
    public ResponseEntity<?> getVendorByEmail(@RequestParam String email, HttpServletRequest request) {
        try {
            String header = request.getHeader("Authorization");
            if (header == null || !header.startsWith("Bearer ")) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No valid token found"));
            }
            String token = header.substring(7);
            String tokenEmail = jwtUtil.getEmailFromToken(token);
            String tokenRole = jwtUtil.getRoleFromToken(token);

            if (!"ADMIN".equalsIgnoreCase(tokenRole)
                    && (tokenEmail == null || !tokenEmail.equalsIgnoreCase(email != null ? email.trim() : ""))) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }

            return ResponseEntity.ok(vendorService.getVendorByEmail(email != null ? email.trim() : ""));
        } catch (RuntimeException e) {
            if ("Vendor not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    private boolean isAdminRequest(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            return false;
        }
        String role = jwtUtil.getRoleFromToken(header.substring(7));
        return "ADMIN".equalsIgnoreCase(role);
    }

    @GetMapping("/admin")
    public ResponseEntity<?> getAllVendorsForAdmin(HttpServletRequest request) {
        try {
            if (!isAdminRequest(request)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }
            return ResponseEntity.ok(vendorService.getAllVendors());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @GetMapping("/admin/{id}")
    public ResponseEntity<?> getVendorByIdForAdmin(@PathVariable Long id, HttpServletRequest request) {
        try {
            if (!isAdminRequest(request)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }
            return ResponseEntity.ok(vendorService.getVendorById(id));
        } catch (RuntimeException e) {
            if ("Vendor not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @PutMapping("/admin/{id}/approve")
    public ResponseEntity<?> approveVendor(@PathVariable Long id, HttpServletRequest request) {
        try {
            if (!isAdminRequest(request)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }
            return ResponseEntity.ok(vendorService.approveVendor(id));
        } catch (RuntimeException e) {
            if ("Vendor not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @PutMapping("/admin/{id}/reject")
    public ResponseEntity<?> rejectVendor(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            HttpServletRequest request
    ) {
        try {
            if (!isAdminRequest(request)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }
            String reason = body != null ? body.get("reason") : null;
            return ResponseEntity.ok(vendorService.rejectVendor(id, reason));
        } catch (RuntimeException e) {
            if ("Vendor not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @PutMapping("/admin/{id}/status")
    public ResponseEntity<?> updateVendorStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            HttpServletRequest request
    ) {
        try {
            if (!isAdminRequest(request)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }
            return ResponseEntity.ok(vendorService.updateVendorStatus(id, body.get("status")));
        } catch (RuntimeException e) {
            if ("Vendor not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            if (e.getMessage() != null && e.getMessage().startsWith("Invalid vendor status")) {
                return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteVendor(@PathVariable Long id, HttpServletRequest request) {
        try {
            String header = request.getHeader("Authorization");
            if (header == null || !header.startsWith("Bearer ")) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "No valid token found"));
            }
            String token = header.substring(7);
            String role = jwtUtil.getRoleFromToken(token);

            if ("ADMIN".equalsIgnoreCase(role)) {
                // Admin can delete any vendor. Just verify it exists.
                vendorService.getVendorById(id);
            } else if ("VENDOR".equalsIgnoreCase(role)) {
                String email = jwtUtil.getEmailFromToken(token);
                // Get the authenticated vendor's own vendor ID
                Long myVendorId = getAuthenticatedVendorId(email);

                // Ownership check
                if (!myVendorId.equals(id)) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
                }
                // Verify it exists
                vendorService.getVendorById(id);
            } else {
                // USER or other roles
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }

            vendorService.deleteVendor(id);
            return ResponseEntity.ok(Map.of("message", "Vendor deleted successfully"));
        } catch (Exception e) {
            if ("Vendor not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/profile")
    public ResponseEntity<?> getMyVendorProfile(HttpServletRequest request) {
        try {
            String email = requireVendorEmail(request);
            return ResponseEntity.ok(vendorService.getVendorByEmail(email));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        } catch (RuntimeException e) {
            if ("Vendor not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateMyVendorProfile(
            @RequestBody Map<String, String> body,
            HttpServletRequest request
    ) {
        try {
            String email = requireVendorEmail(request);
            return ResponseEntity.ok(vendorService.updateProfileName(email, body.get("name")));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        } catch (RuntimeException e) {
            if ("Vendor not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @PostMapping(value = "/profile/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadVendorLogo(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request
    ) {
        try {
            String email = requireVendorEmail(request);
            Vendor current = vendorService.getVendorByEmail(email);
            String previousLogoUrl = current.getProfileImageUrl();

            ImageStorageService.StoredImageResult stored = imageStorageService.storeLogo(file, current.getId());
            Vendor updated = vendorService.updateProfileImageUrl(email, stored.publicUrl());
            if (previousLogoUrl != null && !previousLogoUrl.equals(stored.publicUrl())) {
                imageStorageService.deleteByPublicUrl(previousLogoUrl);
            }
            return ResponseEntity.ok(updated);
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        } catch (RuntimeException e) {
            if ("Vendor not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @DeleteMapping("/profile/image")
    public ResponseEntity<?> deleteVendorLogo(HttpServletRequest request) {
        try {
            String email = requireVendorEmail(request);
            Vendor current = vendorService.getVendorByEmail(email);
            String previousLogoUrl = current.getProfileImageUrl();
            Vendor updated = vendorService.updateProfileImageUrl(email, null);
            imageStorageService.deleteByPublicUrl(previousLogoUrl);
            return ResponseEntity.ok(updated);
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        } catch (RuntimeException e) {
            if ("Vendor not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid token"));
        }
    }

    @GetMapping("/profile/images/{filename}")
    public ResponseEntity<Resource> serveVendorLogo(@PathVariable String filename) {
        try {
            ImageStorageService.LoadedImageResource loaded = imageStorageService.loadLogo(filename);
            return ResponseEntity.ok()
                    .header(HttpHeaders.CACHE_CONTROL, "public, max-age=86400")
                    .header("X-Content-Type-Options", "nosniff")
                    .contentType(MediaType.parseMediaType(loaded.contentType()))
                    .body(loaded.resource());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }
}
