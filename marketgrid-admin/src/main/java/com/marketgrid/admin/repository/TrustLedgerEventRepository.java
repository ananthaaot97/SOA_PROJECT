package com.marketgrid.admin.repository;

import com.marketgrid.admin.entity.TrustLedgerEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TrustLedgerEventRepository extends JpaRepository<TrustLedgerEvent, Long> {
    List<TrustLedgerEvent> findAllByOrderBySequenceNumberAsc();
    List<TrustLedgerEvent> findAllByOrderBySequenceNumberDesc();
    Optional<TrustLedgerEvent> findTopByOrderBySequenceNumberDesc();
    Optional<TrustLedgerEvent> findByEventId(String eventId);
}
