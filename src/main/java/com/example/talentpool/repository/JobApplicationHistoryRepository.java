package com.example.talentpool.repository;

import com.example.talentpool.domain.JobApplicationHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;

import java.util.List;
import java.util.UUID;

public interface JobApplicationHistoryRepository extends JpaRepository<JobApplicationHistory, UUID> {
    List<JobApplicationHistory> findByApplicationIdOrderByChangedAtAsc(UUID applicationId);
    void deleteByApplicationId(UUID applicationId);

    /** [applicationId, waktu withdraw terakhir] untuk lamaran yang ditarik kandidat. */
    @Query("select h.application.id, max(h.changedAt) from JobApplicationHistory h "
            + "where h.eventType = 'WITHDRAWN' and h.application.id in :ids group by h.application.id")
    List<Object[]> lastWithdrawnAt(@Param("ids") Collection<UUID> applicationIds);

}
