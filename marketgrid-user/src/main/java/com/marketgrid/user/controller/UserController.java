package com.marketgrid.user.controller;

import com.marketgrid.user.config.JwtUtil;
import com.marketgrid.user.entity.User;
import com.marketgrid.user.service.UserService;
import com.marketgrid.user.storage.ImageStorageService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/users")
public class UserController {

    private final UserService userService;
    private final JwtUtil jwtUtil;
    private final ImageStorageService imageStorageService;

    public UserController(UserService userService, JwtUtil jwtUtil, ImageStorageService imageStorageService) {
        this.userService = userService;
        this.jwtUtil = jwtUtil;
        this.imageStorageService = imageStorageService;
    }

    private String requireBuyerEmail(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            throw new SecurityException("Unauthorized");
        }
        String token = header.substring(7);
        jwtUtil.validateToken(token);
        String role = jwtUtil.getRoleFromToken(token);
        if (!"USER".equalsIgnoreCase(role)) {
            throw new IllegalStateException("Buyer (USER) role required");
        }
        return jwtUtil.getEmailFromToken(token);
    }

    private boolean isAdminRequest(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            return false;
        }
        String token = header.substring(7);
        jwtUtil.validateToken(token);
        String role = jwtUtil.getRoleFromToken(token);
        return "ADMIN".equalsIgnoreCase(role);
    }

    private User sanitize(User user) {
        user.setPassword(null);
        if (user.getStatus() == null) {
            user.setStatus("ACTIVE");
        }
        return user;
    }

    @PostMapping("/signup")
    public ResponseEntity<?> signup(@RequestBody User user) {
        try {
            if ("ADMIN".equalsIgnoreCase(user.getRole())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Admin registration is not allowed"));
            }
            User savedUser = userService.signup(user);
            return ResponseEntity.ok(sanitize(savedUser));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> credentials) {
        try {
            String token = userService.login(credentials.get("email"), credentials.get("password"));
            return ResponseEntity.ok(Map.of("token", token));
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage() : "Authentication failed";
            if (msg.toLowerCase().contains("suspended") || msg.toLowerCase().contains("inactive")) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", msg));
            }
            return ResponseEntity.badRequest().body(Map.of("error", msg));
        }
    }

    @GetMapping("/by-email")
    public ResponseEntity<?> getUserByEmail(@RequestParam String email, HttpServletRequest request) {
        try {
            String header = request.getHeader("Authorization");
            if (header == null || !header.startsWith("Bearer ")) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
            }
            String token = header.substring(7);
            jwtUtil.validateToken(token);
            String tokenEmail = jwtUtil.getEmailFromToken(token);
            String tokenRole = jwtUtil.getRoleFromToken(token);

            if (!"ADMIN".equalsIgnoreCase(tokenRole)
                    && (tokenEmail == null || !tokenEmail.equalsIgnoreCase(email != null ? email.trim() : ""))) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied"));
            }

            User user = userService.getUserByEmail(email != null ? email.trim() : "");
            return ResponseEntity.ok(sanitize(user));
        } catch (RuntimeException e) {
            if ("User not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }
    }

    @GetMapping("/admin")
    public ResponseEntity<?> getAllUsersForAdmin(HttpServletRequest request) {
        try {
            if (!isAdminRequest(request)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Admin access required"));
            }
            List<User> users = userService.getAllUsers().stream().map(this::sanitize).toList();
            return ResponseEntity.ok(users);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }
    }

    @GetMapping("/admin/{id}")
    public ResponseEntity<?> getUserByIdForAdmin(@PathVariable Long id, HttpServletRequest request) {
        try {
            if (!isAdminRequest(request)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Admin access required"));
            }
            return ResponseEntity.ok(sanitize(userService.getUserById(id)));
        } catch (RuntimeException e) {
            if ("User not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }
    }

    @PutMapping("/admin/{id}/status")
    public ResponseEntity<?> updateUserStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            HttpServletRequest request
    ) {
        try {
            if (!isAdminRequest(request)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Admin access required"));
            }
            User updated = userService.updateUserStatus(id, body.get("status"));
            return ResponseEntity.ok(sanitize(updated));
        } catch (RuntimeException e) {
            if ("User not found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
            }
            if (e.getMessage() != null && e.getMessage().startsWith("Invalid status")) {
                return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
            }
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }
    }

    @GetMapping("/profile")
    public ResponseEntity<?> getMyProfile(HttpServletRequest request) {
        try {
            String email = requireBuyerEmail(request);
            return ResponseEntity.ok(sanitize(userService.getUserByEmail(email)));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateMyProfile(
            @RequestBody Map<String, String> body,
            HttpServletRequest request
    ) {
        try {
            String email = requireBuyerEmail(request);
            User updated = userService.updateProfileName(email, body.get("name"));
            return ResponseEntity.ok(sanitize(updated));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }
    }

    @PostMapping(value = "/profile/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadProfileImage(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request
    ) {
        try {
            String email = requireBuyerEmail(request);
            User current = userService.getUserByEmail(email);
            String previousImageUrl = current.getProfileImageUrl();

            ImageStorageService.StoredImageResult stored = imageStorageService.storeProfileImage(file, current.getId());
            User updated = userService.updateProfileImageUrl(email, stored.publicUrl());
            if (previousImageUrl != null && !previousImageUrl.equals(stored.publicUrl())) {
                imageStorageService.deleteByPublicUrl(previousImageUrl);
            }
            return ResponseEntity.ok(sanitize(updated));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }
    }

    @DeleteMapping("/profile/image")
    public ResponseEntity<?> deleteProfileImage(HttpServletRequest request) {
        try {
            String email = requireBuyerEmail(request);
            User current = userService.getUserByEmail(email);
            String previousImageUrl = current.getProfileImageUrl();
            User updated = userService.updateProfileImageUrl(email, null);
            imageStorageService.deleteByPublicUrl(previousImageUrl);
            return ResponseEntity.ok(sanitize(updated));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }
    }

    @GetMapping("/profile/images/{filename}")
    public ResponseEntity<Resource> serveProfileImage(@PathVariable String filename) {
        try {
            ImageStorageService.LoadedImageResource loaded = imageStorageService.loadProfileImage(filename);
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
