package com.marketgrid.admin.controller;

import com.marketgrid.admin.service.TrustLedgerService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/admin/ledger")
public class TrustLedgerController {

    private final TrustLedgerService trustLedgerService;

    public TrustLedgerController(TrustLedgerService trustLedgerService) {
        this.trustLedgerService = trustLedgerService;
    }

    @GetMapping("/events")
    public ResponseEntity<?> listEvents(
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(trustLedgerService.getLedgerSnapshot(eventType, search, from, to, page, size));
    }

    @PostMapping("/verify")
    public ResponseEntity<?> verifyChain() {
        return ResponseEntity.ok(trustLedgerService.verifyChain());
    }
}
