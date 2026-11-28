package com.marketgrid.vendor.controller;

import com.marketgrid.vendor.config.JwtUtil;
import com.marketgrid.vendor.entity.Vendor;
import com.marketgrid.vendor.repository.VendorRepository;
import com.marketgrid.vendor.service.VendorService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/vendors")
public class VendorController {

    private final VendorService vendorService;
    private final VendorRepository vendorRepository;
    private final JwtUtil jwtUtil;

    public VendorController(VendorService vendorService, VendorRepository vendorRepository, JwtUtil jwtUtil) {
        this.vendorService = vendorService;
        this.vendorRepository = vendorRepository;
        this.jwtUtil = jwtUtil;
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
            String email = getAuthenticatedEmail(request);
            // Lock the email to the authenticated user's email
            vendor.setEmail(email);
            Vendor saved = vendorService.createVendor(vendor);
            return ResponseEntity.ok(saved);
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
    public ResponseEntity<?> getVendorByEmail(@RequestParam String email) {
        try {
            return ResponseEntity.ok(vendorService.getVendorByEmail(email));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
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
}
