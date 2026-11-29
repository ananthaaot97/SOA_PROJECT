package com.marketgrid.vendor.service;

import com.marketgrid.vendor.entity.Vendor;
import com.marketgrid.vendor.repository.VendorRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
public class VendorService {

    private static final Set<String> VALID_STATUSES = Set.of("PENDING", "APPROVED", "REJECTED", "SUSPENDED");

    private final VendorRepository vendorRepository;

    public VendorService(VendorRepository vendorRepository) {
        this.vendorRepository = vendorRepository;
    }

    public Vendor createVendor(Vendor vendor) {
        if (vendor == null || vendor.getName() == null || vendor.getName().trim().length() < 2
                || vendor.getName().trim().length() > 100) {
            throw new IllegalArgumentException("Store name must be between 2 and 100 characters.");
        }
        if (vendor.getEmail() != null && vendorRepository.findByEmail(vendor.getEmail()).isPresent()) {
            throw new RuntimeException("Vendor profile already exists for this email");
        }
        vendor.setName(vendor.getName().trim());
        vendor.setStatus("PENDING");
        vendor.setRejectionReason(null);
        vendor.setCreatedAt(LocalDateTime.now());
        return vendorRepository.save(vendor);
    }

    public Vendor getVendorById(Long id) {
        return vendorRepository.findById(id).orElseThrow(() -> new RuntimeException("Vendor not found"));
    }

    public List<Vendor> getAllVendors() {
        return vendorRepository.findAll();
    }

    public Vendor getVendorByEmail(String email) {
        return vendorRepository.findByEmail(email).orElseThrow(() -> new RuntimeException("Vendor not found"));
    }

    public Vendor approveVendor(Long id) {
        Vendor vendor = getVendorById(id);
        vendor.setStatus("APPROVED");
        vendor.setRejectionReason(null);
        return vendorRepository.save(vendor);
    }

    public Vendor rejectVendor(Long id, String reason) {
        Vendor vendor = getVendorById(id);
        vendor.setStatus("REJECTED");
        vendor.setRejectionReason(reason != null && !reason.isBlank() ? reason.trim() : "Application did not meet marketplace criteria");
        return vendorRepository.save(vendor);
    }

    public Vendor updateVendorStatus(Long id, String status) {
        String normalized = status == null ? "" : status.trim().toUpperCase();
        if (!VALID_STATUSES.contains(normalized)) {
            throw new RuntimeException("Invalid vendor status. Allowed: PENDING, APPROVED, REJECTED, SUSPENDED");
        }
        Vendor vendor = getVendorById(id);
        vendor.setStatus(normalized);
        if ("APPROVED".equals(normalized)) {
            vendor.setRejectionReason(null);
        }
        return vendorRepository.save(vendor);
    }

    public void deleteVendor(Long id) {
        vendorRepository.deleteById(id);
    }

    public Vendor updateProfileName(String email, String name) {
        if (name == null || name.trim().length() < 2 || name.trim().length() > 100) {
            throw new IllegalArgumentException("Store name must be between 2 and 100 characters.");
        }
        Vendor vendor = getVendorByEmail(email);
        vendor.setName(name.trim());
        return vendorRepository.save(vendor);
    }

    public Vendor updateProfileImageUrl(String email, String profileImageUrl) {
        Vendor vendor = getVendorByEmail(email);
        vendor.setProfileImageUrl(profileImageUrl);
        return vendorRepository.save(vendor);
    }
}
