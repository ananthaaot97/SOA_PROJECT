package com.marketgrid.admin.service;

import com.marketgrid.admin.entity.TrustLedgerEvent;
import com.marketgrid.admin.repository.TrustLedgerEventRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class TrustLedgerService {

    public static final String GENESIS_HASH = "0".repeat(64);
    public static final String HASH_ALGORITHM = "SHA-256 Chained";

    private final TrustLedgerEventRepository ledgerRepository;
    private volatile String lastVerificationStatus = "VERIFIED";
    private volatile String lastVerifiedAt;

    public TrustLedgerService(TrustLedgerEventRepository ledgerRepository) {
        this.ledgerRepository = ledgerRepository;
    }

    @Transactional
    public synchronized TrustLedgerEvent appendEvent(
            String eventType,
            String correlationId,
            String actor,
            String targetSystem,
            String eventDetails
    ) {
        TrustLedgerEvent latest = ledgerRepository.findTopByOrderBySequenceNumberDesc().orElse(null);
        long nextSeq = latest != null ? latest.getSequenceNumber() + 1L : 1L;
        String prevHash = latest != null ? latest.getCurrentHash() : GENESIS_HASH;

        String eventId = "EVT-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();
        String timestampIso = Instant.now().truncatedTo(ChronoUnit.MILLIS).toString();
        String normalizedType = normalize(eventType, "SYSTEM_EVENT").toUpperCase();
        String normalizedCorr = normalize(correlationId, "CORR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        String normalizedActor = normalize(actor, "system");
        String normalizedTarget = normalize(targetSystem, "marketgrid-admin");
        String normalizedDetails = normalize(eventDetails, "No additional details");

        String currentHash = computeEventHash(
                nextSeq,
                eventId,
                timestampIso,
                normalizedType,
                normalizedCorr,
                normalizedActor,
                normalizedTarget,
                normalizedDetails,
                prevHash
        );

        TrustLedgerEvent event = new TrustLedgerEvent();
        event.setSequenceNumber(nextSeq);
        event.setEventId(eventId);
        event.setTimestampIso(timestampIso);
        event.setCreatedAt(LocalDateTime.now());
        event.setEventType(normalizedType);
        event.setCorrelationId(normalizedCorr);
        event.setActor(normalizedActor);
        event.setTargetSystem(normalizedTarget);
        event.setEventDetails(normalizedDetails);
        event.setPreviousHash(prevHash);
        event.setCurrentHash(currentHash);

        return ledgerRepository.save(event);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> verifyChain() {
        List<TrustLedgerEvent> events = ledgerRepository.findAllByOrderBySequenceNumberAsc();
        List<Map<String, Object>> tamperedBlocks = new ArrayList<>();

        String expectedPrev = GENESIS_HASH;
        long expectedSeq = 1L;
        int validCount = 0;

        for (TrustLedgerEvent ev : events) {
            boolean seqOk = ev.getSequenceNumber() != null && ev.getSequenceNumber() == expectedSeq;
            boolean linkOk = expectedPrev.equals(ev.getPreviousHash());
            String recomputed = computeHashForEntity(ev);
            boolean hashOk = recomputed.equals(ev.getCurrentHash());

            if (seqOk && linkOk && hashOk) {
                validCount++;
            } else {
                Map<String, Object> issue = new LinkedHashMap<>();
                issue.put("sequenceNumber", ev.getSequenceNumber());
                issue.put("eventId", ev.getEventId());
                issue.put("eventType", ev.getEventType());
                issue.put("storedHash", ev.getCurrentHash());
                issue.put("expectedHash", recomputed);
                issue.put("reason", !hashOk
                        ? "Canonical SHA-256 digest mismatch (record altered)"
                        : (!linkOk ? "Previous-hash chain link broken" : "Sequence ordering gap detected"));
                tamperedBlocks.add(issue);
            }

            expectedPrev = ev.getCurrentHash() != null ? ev.getCurrentHash() : "";
            expectedSeq++;
        }

        int total = events.size();
        double integrity = total == 0 ? 100.0 : Math.round(((validCount * 1000.0) / total)) / 10.0;
        String status = tamperedBlocks.isEmpty() ? "VERIFIED" : "TAMPER_DETECTED";
        String verifiedAt = Instant.now().truncatedTo(ChronoUnit.MILLIS).toString();

        this.lastVerificationStatus = status;
        this.lastVerifiedAt = verifiedAt;

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("status", status);
        result.put("tamperEvidentNotice", "Cryptographically chained SHA-256 tamper-evident ledger backed by PostgreSQL");
        result.put("chainIntegrityPercent", integrity);
        result.put("blocksSequenced", total);
        result.put("validBlocks", validCount);
        result.put("totalEvents", total);
        result.put("hashAlgorithm", HASH_ALGORITHM);
        result.put("genesisHash", GENESIS_HASH);
        result.put("latestHash", events.isEmpty() ? GENESIS_HASH : events.get(events.size() - 1).getCurrentHash());
        result.put("lastVerifiedAt", verifiedAt);
        result.put("tamperedBlocks", tamperedBlocks);
        return result;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getLedgerSnapshot(
            String eventType,
            String search,
            LocalDate from,
            LocalDate to,
            int page,
            int size
    ) {
        String typeFilter = eventType != null ? eventType.trim().toUpperCase() : "";
        String searchFilter = search != null ? search.trim().toLowerCase() : "";
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);

        List<TrustLedgerEvent> allDesc = ledgerRepository.findAllByOrderBySequenceNumberDesc();
        List<TrustLedgerEvent> filtered = allDesc.stream()
                .filter(ev -> typeFilter.isEmpty() || "ALL".equals(typeFilter) || typeFilter.equalsIgnoreCase(ev.getEventType()))
                .filter(ev -> {
                    if (searchFilter.isEmpty()) return true;
                    return contains(ev.getEventId(), searchFilter)
                            || contains(ev.getEventType(), searchFilter)
                            || contains(ev.getCorrelationId(), searchFilter)
                            || contains(ev.getActor(), searchFilter)
                            || contains(ev.getTargetSystem(), searchFilter)
                            || contains(ev.getEventDetails(), searchFilter)
                            || contains(ev.getCurrentHash(), searchFilter);
                })
                .filter(ev -> from == null || (ev.getCreatedAt() != null && !ev.getCreatedAt().toLocalDate().isBefore(from)))
                .filter(ev -> to == null || (ev.getCreatedAt() != null && !ev.getCreatedAt().toLocalDate().isAfter(to)))
                .toList();

        int fromIdx = Math.min(safePage * safeSize, filtered.size());
        int toIdx = Math.min(fromIdx + safeSize, filtered.size());
        List<TrustLedgerEvent> paged = filtered.subList(fromIdx, toIdx);

        Map<String, Object> verification = verifyChain();

        List<String> availableTypes = allDesc.stream()
                .map(TrustLedgerEvent::getEventType)
                .distinct()
                .sorted()
                .toList();

        Map<String, Object> overview = new LinkedHashMap<>();
        overview.put("chainIntegrityPercent", verification.get("chainIntegrityPercent"));
        overview.put("blocksSequenced", verification.get("blocksSequenced"));
        overview.put("totalEvents", verification.get("totalEvents"));
        overview.put("hashAlgorithm", HASH_ALGORITHM);
        overview.put("verificationStatus", verification.get("status"));
        overview.put("lastVerifiedAt", verification.get("lastVerifiedAt"));
        overview.put("latestHash", verification.get("latestHash"));
        overview.put("genesisHash", GENESIS_HASH);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("overview", overview);
        response.put("tamperedBlocks", verification.get("tamperedBlocks"));
        response.put("availableEventTypes", availableTypes);
        response.put("events", paged);
        response.put("page", safePage);
        response.put("size", safeSize);
        response.put("totalFiltered", filtered.size());
        response.put("totalPages", (int) Math.ceil((double) filtered.size() / safeSize));
        return response;
    }

    public static String computeHashForEntity(TrustLedgerEvent ev) {
        return computeEventHash(
                ev.getSequenceNumber(),
                ev.getEventId(),
                ev.getTimestampIso(),
                ev.getEventType(),
                ev.getCorrelationId(),
                ev.getActor(),
                ev.getTargetSystem(),
                ev.getEventDetails(),
                ev.getPreviousHash()
        );
    }

    public static String computeEventHash(
            Long sequenceNumber,
            String eventId,
            String timestampIso,
            String eventType,
            String correlationId,
            String actor,
            String targetSystem,
            String eventDetails,
            String previousHash
    ) {
        String canonical = buildCanonicalPayload(
                sequenceNumber,
                eventId,
                timestampIso,
                eventType,
                correlationId,
                actor,
                targetSystem,
                eventDetails,
                previousHash
        );
        return sha256Hex(canonical);
    }

    public static String buildCanonicalPayload(
            Long sequenceNumber,
            String eventId,
            String timestampIso,
            String eventType,
            String correlationId,
            String actor,
            String targetSystem,
            String eventDetails,
            String previousHash
    ) {
        return String.join("|",
                String.valueOf(sequenceNumber != null ? sequenceNumber : 0L),
                safe(eventId),
                safe(timestampIso),
                safe(eventType),
                safe(correlationId),
                safe(actor),
                safe(targetSystem),
                safe(eventDetails),
                safe(previousHash)
        );
    }

    private static String sha256Hex(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", e);
        }
    }

    private static boolean contains(String haystack, String needle) {
        return haystack != null && haystack.toLowerCase().contains(needle);
    }

    private static String normalize(String val, String fallback) {
        return val != null && !val.isBlank() ? val.trim() : fallback;
    }

    private static String safe(String val) {
        return val != null ? val : "";
    }
}
