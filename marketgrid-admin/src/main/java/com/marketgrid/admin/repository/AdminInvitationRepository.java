package com.marketgrid.admin.repository;

import com.marketgrid.admin.entity.AdminInvitation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AdminInvitationRepository extends JpaRepository<AdminInvitation, Long> {
    Optional<AdminInvitation> findByInvitationTokenHash(String invitationTokenHash);
    List<AdminInvitation> findAllByOrderByCreatedAtDesc();
}
