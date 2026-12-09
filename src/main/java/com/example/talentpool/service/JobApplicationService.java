package com.example.talentpool.service;

import com.example.talentpool.domain.*;
import com.example.talentpool.dto.JobApplicationResponse;
import com.example.talentpool.dto.TalentApplicationHistoryResponse;
import com.example.talentpool.dto.JobApplicationStageRequest;
import com.example.talentpool.dto.JobApplicationUpsertRequest;
import com.example.talentpool.exception.BadRequestException;
import com.example.talentpool.exception.ResourceNotFoundException;
import com.example.talentpool.repository.CandidateRepository;
import com.example.talentpool.repository.JobApplicationRepository;
import com.example.talentpool.repository.JobApplicationHistoryRepository;
import com.example.talentpool.repository.JobListingRepository;
import jakarta.transaction.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class JobApplicationService {
    private final JobApplicationRepository repository;
    private final JobApplicationHistoryRepository historyRepository;
    private final CandidateRepository candidateRepository;
    private final JobListingRepository jobListingRepository;
    private final CandidateMapper candidateMapper;

    public JobApplicationService(
            JobApplicationRepository repository,
            JobApplicationHistoryRepository historyRepository,
            CandidateRepository candidateRepository,
            JobListingRepository jobListingRepository,
            CandidateMapper candidateMapper
    ) {
        this.repository = repository;
        this.historyRepository = historyRepository;
        this.candidateRepository = candidateRepository;
        this.jobListingRepository = jobListingRepository;
        this.candidateMapper = candidateMapper;
    }

    /** Dipakai alur HC (tambah kandidat, jadwal interview): lamaran baru ditandai ditambahkan HC. */
    @Transactional
    public JobApplicationResponse assign(UUID jobListingId, UUID candidateId, JobApplicationUpsertRequest request) {
        return assign(jobListingId, candidateId, request, true);
    }

    @Transactional
    public JobApplicationResponse assign(UUID jobListingId, UUID candidateId, JobApplicationUpsertRequest request, boolean addedByHr) {
        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResourceNotFoundException("Kandidat tidak ditemukan: " + candidateId));
        JobListing job = jobListingRepository.findById(jobListingId)
                .orElseThrow(() -> new ResourceNotFoundException("Job listing tidak ditemukan: " + jobListingId));
        if (job.getStatus() == JobListingStatus.CLOSED) {
            throw new BadRequestException("Kandidat tidak dapat dimasukkan ke lowongan yang sudah CLOSED");
        }

        JobApplication application = repository.findByCandidateIdAndJobListingId(candidateId, jobListingId)
                .orElseGet(JobApplication::new);
        boolean newApplication = application.getId() == null;
        if (newApplication) application.setAddedByHr(addedByHr);
        HiringStage previousStage = application.getStage();
        ApplicationStatus previousStatus = application.getStatus();
        HiringStage stage = request != null && request.stage() != null
                ? request.stage()
                : newApplication ? HiringStage.NEW_CANDIDATE : application.getStage();

        application.setCandidate(candidate);
        application.setJobListing(job);
        application.setStage(stage);
        application.setStatus(statusFor(stage, null));
        if (request != null && request.notes() != null) {
            application.setNotes(trimToNull(request.notes()));
        }

        syncCandidate(candidate, job, stage, application.getStatus());
        candidateRepository.save(candidate);
        JobApplication saved = repository.save(application);
        if (newApplication) {
            recordHistory(saved, "APPLIED", request == null ? null : request.notes());
        } else if (previousStage != saved.getStage() || previousStatus != saved.getStatus()) {
            recordHistory(saved, "STAGE_CHANGED", request == null ? null : request.notes());
        }
        return toResponse(saved);
    }

    @Transactional
    public JobApplicationResponse updateStage(UUID id, JobApplicationStageRequest request) {
        JobApplication application = getEntity(id);
        application.setStage(request.stage());
        application.setStatus(statusFor(request.stage(), request.status()));
        if (request.notes() != null) {
            application.setNotes(trimToNull(request.notes()));
        }
        syncCandidate(application.getCandidate(), application.getJobListing(), request.stage(), application.getStatus());
        candidateRepository.save(application.getCandidate());
        JobApplication saved = repository.save(application);
        recordHistory(saved, "STAGE_CHANGED", request.notes());
        return toResponse(saved);
    }

    @Transactional
    public JobApplicationResponse setPotential(UUID id, boolean potential) {
        JobApplication application = getEntity(id);
        application.setPotential(potential);
        if (potential) promoteToScreening(application);
        return toResponse(repository.save(application));
    }

    /**
     * Kandidat yang ditandai potensial masuk Pipeline dan langsung berada di tahap Screening.
     * Hanya untuk lamaran yang masih di tahap Baru dan belum ditarik kandidat; tahap yang sudah lebih jauh tidak diubah.
     * Saat tanda potensial dilepas, tahap tidak dikembalikan.
     */
    boolean promoteToScreening(JobApplication application) {
        if (application.getStage() != HiringStage.NEW_CANDIDATE || application.getStatus() == ApplicationStatus.WITHDRAWN) return false;
        application.setStage(HiringStage.SCREENING);
        application.setStatus(statusFor(HiringStage.SCREENING, null));
        syncCandidate(application.getCandidate(), application.getJobListing(), HiringStage.SCREENING, application.getStatus());
        candidateRepository.save(application.getCandidate());
        recordHistory(application, "STAGE_CHANGED", "Ditandai potensial, masuk tahap Screening");
        return true;
    }

    /** Merapikan data lama: lamaran potensial yang masih di tahap Baru dipindah ke Screening. Dijalankan sekali saat aplikasi start. */
    @Transactional
    public int promoteExistingPotentials() {
        int count = 0;
        for (JobApplication application : repository.findByPotentialTrueAndStage(HiringStage.NEW_CANDIDATE)) {
            if (promoteToScreening(application)) {
                repository.save(application);
                count++;
            }
        }
        return count;
    }

    @Transactional
    public Page<JobApplicationResponse> list(Pageable pageable) {
        return repository.findAll(pageable).map(this::toResponse);
    }

    @Transactional
    public Page<JobApplicationResponse> list(HiringStage stage, Pageable pageable) {
        if (stage == null) return list(pageable);
        return repository.findByStage(stage, pageable).map(this::toResponse);
    }

    /** Jumlah lamaran per tahap untuk chip filter; tahap tanpa lamaran bernilai 0. */
    @Transactional
    public java.util.Map<String, Long> stageCounts() {
        java.util.Map<String, Long> counts = new java.util.LinkedHashMap<>();
        for (HiringStage stage : HiringStage.values()) counts.put(stage.name(), 0L);
        repository.countGroupedByStage().forEach(row -> {
            if (row[0] != null) counts.put(String.valueOf(row[0]), ((Number) row[1]).longValue());
        });
        return counts;
    }

    @Transactional
    public java.util.List<JobApplicationResponse> listByCandidate(UUID candidateId) {
        return repository.findByCandidateId(candidateId, org.springframework.data.domain.Pageable.unpaged(
                org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "appliedAt")))
                .map(this::toResponse).getContent();
    }

    @Transactional
    public Page<JobApplicationResponse> listByJob(UUID jobListingId, Pageable pageable) {
        if (!jobListingRepository.existsById(jobListingId)) {
            throw new ResourceNotFoundException("Job listing tidak ditemukan: " + jobListingId);
        }
        Page<JobApplication> page = repository.findByJobListingId(jobListingId, pageable);
        java.util.List<UUID> withdrawnIds = page.getContent().stream()
                .filter(a -> a.getStatus() == ApplicationStatus.WITHDRAWN).map(JobApplication::getId).toList();
        java.util.Map<UUID, java.time.Instant> withdrawnAt = new java.util.HashMap<>();
        if (!withdrawnIds.isEmpty()) {
            historyRepository.lastWithdrawnAt(withdrawnIds).forEach(row -> withdrawnAt.put((UUID) row[0], (java.time.Instant) row[1]));
        }
        return page.map(application -> toResponse(application, withdrawnAt.get(application.getId())));
    }

    @Transactional
    public void delete(UUID id) {
        JobApplication application = getEntity(id);
        Candidate candidate = application.getCandidate();
        repository.delete(application);
        repository.flush();

        repository.findFirstByCandidateIdOrderByUpdatedAtDesc(candidate.getId()).ifPresentOrElse(
                remaining -> syncCandidate(candidate, remaining.getJobListing(), remaining.getStage(), remaining.getStatus()),
                () -> {
                    candidate.setMovedToJobListing(false);
                    candidate.setJobPosition(null);
                    candidate.setHiringStage(null);
                    if (candidate.getStatus() == CandidateStatus.HIRED || candidate.getStatus() == CandidateStatus.REJECTED || candidate.getStatus() == CandidateStatus.WITHDRAWN) {
                        candidate.setStatus(null);
                    }
                }
        );
        candidateRepository.save(candidate);
    }

    public JobApplicationResponse toResponse(JobApplication application) {
        return toResponse(application, null);
    }

    public JobApplicationResponse toResponse(JobApplication application, java.time.Instant withdrawnAt) {
        // Hanya lamaran yang sedang ditarik; data lama tanpa riwayat memakai updatedAt.
        if (application.getStatus() != ApplicationStatus.WITHDRAWN) withdrawnAt = null;
        else if (withdrawnAt == null) withdrawnAt = application.getUpdatedAt();
        return new JobApplicationResponse(
                application.getId(), application.getCandidate().getId(), application.getCandidate().getFullName(),
                application.getJobListing().getId(), application.getJobListing().getTitle(), application.getStage(),
                application.getStatus(), application.getNotes(), application.getAppliedAt(), application.getUpdatedAt(),
                application.isPotential(), application.isAddedByHr(), candidateMapper.toListItem(application.getCandidate()),
                withdrawnAt
        );
    }

    /** Riwayat perpindahan tahap sebuah lamaran (terlama lebih dulu), untuk Pipeline di back office. */
    @Transactional
    public java.util.List<TalentApplicationHistoryResponse> history(UUID id) {
        JobApplication application = getEntity(id);
        java.util.List<TalentApplicationHistoryResponse> items = historyRepository.findByApplicationIdOrderByChangedAtAsc(id).stream()
                .map(item -> new TalentApplicationHistoryResponse(item.getId(), item.getStage(), item.getStatus(),
                        item.getEventType(), item.getNotes(), item.getChangedAt()))
                .toList();
        if (!items.isEmpty()) return items;
        // Lamaran lama sebelum riwayat dicatat: tampilkan titik awal dan kondisi sekarang.
        java.util.List<TalentApplicationHistoryResponse> fallback = new java.util.ArrayList<>();
        fallback.add(new TalentApplicationHistoryResponse(null, HiringStage.NEW_CANDIDATE, ApplicationStatus.ACTIVE, "APPLIED", null, application.getAppliedAt()));
        if (application.getStage() != HiringStage.NEW_CANDIDATE || application.getStatus() != ApplicationStatus.ACTIVE) {
            fallback.add(new TalentApplicationHistoryResponse(null, application.getStage(), application.getStatus(), "CURRENT_STATUS", null, application.getUpdatedAt()));
        }
        return fallback;
    }

    public void recordHistory(JobApplication application, String eventType, String notes) {
        JobApplicationHistory history = new JobApplicationHistory();
        history.setApplication(application);
        history.setStage(application.getStage());
        history.setStatus(application.getStatus());
        history.setEventType(eventType);
        history.setNotes(trimToNull(notes));
        historyRepository.save(history);
    }

    private JobApplication getEntity(UUID id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Aplikasi kandidat tidak ditemukan: " + id));
    }

    private void syncCandidate(Candidate candidate, JobListing job, HiringStage stage) {
        syncCandidate(candidate, job, stage, null);
    }

    private void syncCandidate(Candidate candidate, JobListing job, HiringStage stage, ApplicationStatus applicationStatus) {
        candidate.setMovedToJobListing(true);
        candidate.setJobPosition(job.getTitle());
        candidate.setHiringStage(stage.name());
        CandidateStatus current = candidate.getStatus();
        candidate.setStatus(switch (stage) {
            // Lamaran baru tidak otomatis "Potensial"; status itu ditentukan recruiter. Status lama
            // yang sudah final (diterima/ditolak) dikosongkan lagi agar lamaran baru dinilai ulang.
            case NEW_CANDIDATE -> current == CandidateStatus.HIRED || current == CandidateStatus.REJECTED || current == CandidateStatus.WITHDRAWN ? null : current;
            case SCREENING -> CandidateStatus.SCREENED;
            case ASSESSMENT, INTERVIEW, OFFER -> CandidateStatus.AVAILABLE;
            case HIRED -> CandidateStatus.HIRED;
            case REJECTED -> applicationStatus == ApplicationStatus.WITHDRAWN ? CandidateStatus.WITHDRAWN : CandidateStatus.REJECTED;
        });
    }

    private ApplicationStatus statusFor(HiringStage stage, ApplicationStatus requested) {
        if (stage == HiringStage.HIRED) return ApplicationStatus.HIRED;
        // Tahap akhir "tidak lanjut" punya dua alasan: ditolak HC, atau kandidat mengundurkan diri.
        if (stage == HiringStage.REJECTED) return requested == ApplicationStatus.WITHDRAWN ? ApplicationStatus.WITHDRAWN : ApplicationStatus.REJECTED;
        return requested == ApplicationStatus.WITHDRAWN ? ApplicationStatus.WITHDRAWN : ApplicationStatus.ACTIVE;
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
