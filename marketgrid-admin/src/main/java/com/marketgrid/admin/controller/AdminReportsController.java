package com.marketgrid.admin.controller;

import com.marketgrid.admin.service.AnalyticsAndReportsService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/admin/reports")
public class AdminReportsController {

    private final AnalyticsAndReportsService reportsService;

    public AdminReportsController(AnalyticsAndReportsService reportsService) {
        this.reportsService = reportsService;
    }

    @GetMapping("/users")
    public ResponseEntity<?> getUsersReport(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            HttpServletRequest request
    ) {
        return ResponseEntity.ok(reportsService.buildUsersReport(
                request.getHeader(HttpHeaders.AUTHORIZATION), status, search, from, to
        ));
    }

    @GetMapping("/vendors")
    public ResponseEntity<?> getVendorsReport(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            HttpServletRequest request
    ) {
        return ResponseEntity.ok(reportsService.buildVendorsReport(
                request.getHeader(HttpHeaders.AUTHORIZATION), status, search, from, to
        ));
    }

    @GetMapping("/orders")
    public ResponseEntity<?> getOrdersReport(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            HttpServletRequest request
    ) {
        return ResponseEntity.ok(reportsService.buildOrdersReport(
                request.getHeader(HttpHeaders.AUTHORIZATION), search, from, to
        ));
    }
}
