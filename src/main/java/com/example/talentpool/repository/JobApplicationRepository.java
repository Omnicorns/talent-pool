package com.example.talentpool.repository;

import com.example.talentpool.domain.HiringStage;
import com.example.talentpool.domain.JobApplication;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface JobApplicationRepository extends JpaRepository<JobApplication, UUID> {
    Optional<JobApplication> findByCandidateIdAndJobListingId(UUID candidateId, UUID jobListingId);
    Optional<JobApplication> findFirstByCandidateIdOrderByUpdatedAtDesc(UUID candidateId);
    Optional<JobApplication> findByIdAndCandidateId(UUID id, UUID candidateId);
    Page<JobApplication> findByCandidateId(UUID candidateId, Pageable pageable);
    Page<JobApplication> findByStage(HiringStage stage, Pageable pageable);
    Page<JobApplication> findByJobListingId(UUID jobListingId, Pageable pageable);
    long countByJobListingId(UUID jobListingId);

    List<JobApplication> findByPotentialTrueAndStage(HiringStage stage);

    /** [candidateId, jobListingId] semua lamaran, untuk filter demografi per lowongan. */
    @Query("select a.candidate.id, a.jobListing.id from JobApplication a")
    List<Object[]> findCandidateJobPairs();

    long countByJobListingIdAndAddedByHrTrue(UUID jobListingId);
    long countByStage(HiringStage stage);
    boolean existsByJobListingId(UUID jobListingId);
    void deleteByCandidateId(UUID candidateId);

    @Query("select a.stage, count(a) from JobApplication a group by a.stage")
    List<Object[]> countGroupedByStage();

    @Query("select a from JobApplication a join fetch a.jobListing where a.appliedAt >= :from and a.appliedAt < :to")
    List<JobApplication> findAppliedBetween(@org.springframework.data.repository.query.Param("from") java.time.Instant from,
                                           @org.springframework.data.repository.query.Param("to") java.time.Instant to);

    @Query("select count(distinct a.candidate.id) from JobApplication a")
    long countDistinctCandidates();

    @Query("select count(distinct a.candidate.id) from JobApplication a where a.stage = :stage")
    long countDistinctCandidatesByStage(@org.springframework.data.repository.query.Param("stage") HiringStage stage);
}
