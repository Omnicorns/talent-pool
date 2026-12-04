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

    /** [applicationId, waktu withdraw terakhir] untuk lamaran yang pernah ditarik kandidat. */
    @Query("select h.application.id, max(h.changedAt) from JobApplicationHistory h "
            + "where h.eventType = 'WITHDRAWN' and h.application.id in :ids group by h.application.id")
    List<Object[]> lastWithdrawnAt(@Param("ids") Collection<UUID> applicationIds);

    /** [candidateId, jumlah lamaran yang pernah ditarik] (status WITHDRAWN saat ini atau tercatat di riwayat). */
    @Query("select a.candidate.id, count(distinct a.id) from JobApplication a where a.candidate.id in :ids and ("
            + "a.status = com.example.talentpool.domain.ApplicationStatus.WITHDRAWN or exists ("
            + "select h.id from JobApplicationHistory h where h.application = a and h.eventType = 'WITHDRAWN')) "
            + "group by a.candidate.id")
    List<Object[]> withdrawalCounts(@Param("ids") Collection<UUID> candidateIds);
}
