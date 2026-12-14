package com.example.talentpool.service;

import com.example.talentpool.domain.HiringStage;
import com.example.talentpool.domain.RecruitmentSetting;
import com.example.talentpool.dto.ExecutiveSummaryResponse;
import com.example.talentpool.dto.ExecutiveSummaryResponse.MonthlyCount;
import com.example.talentpool.dto.ExecutiveSummaryResponse.PotentialCandidate;
import com.example.talentpool.repository.CandidateRepository;
import com.example.talentpool.repository.JobApplicationRepository;
import com.example.talentpool.repository.RecruitmentSettingRepository;
import com.example.talentpool.repository.JobListingRepository;
import com.example.talentpool.domain.JobApplication;
import com.example.talentpool.domain.JobListing;
import com.example.talentpool.domain.JobListingStatus;
import com.example.talentpool.dto.AnnualSummaryResponse;
import jakarta.transaction.Transactional;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

@Service
public class ExecutiveSummaryService {
    private static final int GROWTH_MONTHS = 6;
    private static final int POTENTIAL_LIMIT = 5;

    private final CandidateRepository candidates;
    private final JobApplicationRepository applications;
    private final RecruitmentSettingRepository settings;
    private final InterviewService interviews;
    private final JobListingRepository jobs;
    private final com.example.talentpool.repository.JobApplicationHistoryRepository history;

    public ExecutiveSummaryService(
            CandidateRepository candidates,
            JobApplicationRepository applications,
            RecruitmentSettingRepository settings,
            InterviewService interviews,
            JobListingRepository jobs,
            com.example.talentpool.repository.JobApplicationHistoryRepository history
    ) {
        this.candidates = candidates;
        this.applications = applications;
        this.settings = settings;
        this.interviews = interviews;
        this.jobs = jobs;
        this.history = history;
    }

    /**
     * Rekap satu tahun: kandidat talent pool baru, lowongan yang dibuka (bukan draf) dan jumlah posisinya,
     * pelamar, diterima, serta tren per bulan. jobIds (opsional) membatasi angka lowongan dan pelamar.
     */
    @Transactional
    public AnnualSummaryResponse annual(Integer requestedYear, Collection<UUID> jobIds) {
        return annual(requestedYear, jobIds, null, null);
    }

    /**
     * @param categories kategori (departemen) lowongan; kosong = semua
     * @param jobStatus  PUBLISHED / CLOSED; null = semua
     */
    public AnnualSummaryResponse annual(Integer requestedYear, Collection<UUID> jobIds, Collection<String> categories, JobListingStatus jobStatus) {
        ZoneId zone = configuredZone();
        int currentYear = java.time.Year.now(zone).getValue();
        int firstYear = Stream.of(candidates.findFirstCreatedAt(), jobs.findFirstCreatedAt())
                .filter(Objects::nonNull)
                .map(i -> i.atZone(zone).getYear())
                .min(Integer::compare)
                .orElse(currentYear);
        firstYear = Math.min(firstYear, currentYear);
        int year = requestedYear == null ? currentYear : Math.max(firstYear, Math.min(currentYear, requestedYear));
        List<Integer> years = new ArrayList<>();
        for (int y = currentYear; y >= firstYear; y--) years.add(y);

        Instant from = YearMonth.of(year, 1).atDay(1).atStartOfDay(zone).toInstant();
        Instant to = YearMonth.of(year + 1, 1).atDay(1).atStartOfDay(zone).toInstant();
        Set<UUID> selected = jobIds == null ? Set.of() : new HashSet<>(jobIds);

        // Lowongan yang dibuat pada tahun itu dan sudah pernah dibuka (bukan draf).
        List<JobListing> yearJobs = jobs.findAll().stream()
                .filter(j -> j.getCreatedAt() != null && !j.getCreatedAt().isBefore(from) && j.getCreatedAt().isBefore(to))
                .filter(j -> j.getStatus() != JobListingStatus.DRAFT)
                .sorted(Comparator.comparing(j -> Objects.toString(j.getTitle(), "").toLowerCase()))
                .toList();
        List<AnnualSummaryResponse.JobOption> options = yearJobs.stream()
                .map(j -> new AnnualSummaryResponse.JobOption(j.getId(), j.getTitle(), j.getDepartment(), j.getStatus().name(), j.getOpenings()))
                .toList();
        List<String> categoryOptions = yearJobs.stream().map(JobListing::getDepartment)
                .filter(d -> d != null && !d.isBlank()).map(String::trim).distinct()
                .sorted(String.CASE_INSENSITIVE_ORDER).toList();
        Set<String> pickedCategories = categories == null ? Set.of()
                : categories.stream().filter(c -> c != null && !c.isBlank()).map(c -> c.trim().toLowerCase()).collect(java.util.stream.Collectors.toSet());
        JobListingStatus status = jobStatus == JobListingStatus.DRAFT ? null : jobStatus;
        boolean filtering = !selected.isEmpty() || !pickedCategories.isEmpty() || status != null;
        List<JobListing> countedJobs = yearJobs.stream()
                .filter(j -> selected.isEmpty() || selected.contains(j.getId()))
                .filter(j -> pickedCategories.isEmpty() || (j.getDepartment() != null && pickedCategories.contains(j.getDepartment().trim().toLowerCase())))
                .filter(j -> status == null || j.getStatus() == status)
                .toList();
        Set<UUID> countedIds = countedJobs.stream().map(JobListing::getId).collect(java.util.stream.Collectors.toSet());
        java.util.function.Predicate<JobApplication> inScope = a -> !filtering
                || (a.getJobListing() != null && countedIds.contains(a.getJobListing().getId()));

        List<JobApplication> apps = applications.findAppliedBetween(from, to).stream().filter(inScope).toList();
        List<Instant> newCandidates = candidates.findCreatedAtBetween(from, to);

        long[] candidatesPerMonth = new long[12];
        long[] applicationsPerMonth = new long[12];
        newCandidates.forEach(i -> { if (i != null) candidatesPerMonth[i.atZone(zone).getMonthValue() - 1]++; });
        apps.forEach(a -> { if (a.getAppliedAt() != null) applicationsPerMonth[a.getAppliedAt().atZone(zone).getMonthValue() - 1]++; });

        // Perpindahan tahap per bulan: tiap lamaran dihitung sekali per tahap (perpindahan pertama ke tahap itu di tahun ini).
        Map<HiringStage, long[]> moves = new java.util.EnumMap<>(HiringStage.class);
        for (HiringStage st : HiringStage.values()) moves.put(st, new long[12]);
        Set<String> seen = new HashSet<>();
        history.findChangedBetween(from, to).stream()
                .filter(h -> h.getStage() != null && h.getChangedAt() != null && h.getApplication() != null && inScope.test(h.getApplication()))
                .sorted(Comparator.comparing(com.example.talentpool.domain.JobApplicationHistory::getChangedAt))
                .forEach(h -> {
                    if (seen.add(h.getApplication().getId() + ":" + h.getStage())) {
                        moves.get(h.getStage())[h.getChangedAt().atZone(zone).getMonthValue() - 1]++;
                    }
                });
        List<AnnualSummaryResponse.MonthPoint> monthly = new ArrayList<>();
        for (int m = 0; m < 12; m++) {
            monthly.add(new AnnualSummaryResponse.MonthPoint(YearMonth.of(year, m + 1).toString(), candidatesPerMonth[m], applicationsPerMonth[m],
                    moves.get(HiringStage.SCREENING)[m], moves.get(HiringStage.ASSESSMENT)[m], moves.get(HiringStage.INTERVIEW)[m],
                    moves.get(HiringStage.OFFER)[m], moves.get(HiringStage.HIRED)[m], moves.get(HiringStage.REJECTED)[m]));
        }

        // Status lamaran saat ini, urut sesuai tahap; lamaran yang ditarik kandidat dihitung terpisah.
        Map<String, Long> stageTotals = new LinkedHashMap<>();
        for (HiringStage st : HiringStage.values()) stageTotals.put(st.name(), 0L);
        stageTotals.put("WITHDRAWN", 0L);
        apps.forEach(a -> {
            String key = a.getStatus() == com.example.talentpool.domain.ApplicationStatus.WITHDRAWN ? "WITHDRAWN"
                    : a.getStage() == null ? HiringStage.NEW_CANDIDATE.name() : a.getStage().name();
            stageTotals.merge(key, 1L, Long::sum);
        });

        return new AnnualSummaryResponse(
                year,
                years,
                options,
                newCandidates.size(),
                countedJobs.size(),
                countedJobs.stream().mapToLong(JobListing::getOpenings).sum(),
                apps.stream().map(a -> a.getCandidate().getId()).distinct().count(),
                apps.size(),
                apps.stream().filter(a -> a.getStage() == HiringStage.HIRED).count(),
                monthly,
                categoryOptions,
                stageTotals
        );
    }

    @Transactional
    public ExecutiveSummaryResponse summary() {
        List<PotentialCandidate> potential = candidates
                .findPotentialVisible(PageRequest.of(0, POTENTIAL_LIMIT))
                .stream()
                .map(c -> new PotentialCandidate(c.getFullName(), c.getJobPosition(), c.isMovedToJobListing()))
                .toList();

        long total = candidates.countVisible();
        long reviewed = Math.min(candidates.countReviewed(), total);

        return new ExecutiveSummaryResponse(
                total,
                applications.countDistinctCandidates(),
                applications.countDistinctCandidatesByStage(HiringStage.INTERVIEW),
                applications.countDistinctCandidatesByStage(HiringStage.HIRED),
                reviewed,
                total - reviewed,
                monthlyGrowth(),
                interviews.upcoming(),
                potential
        );
    }

    /** Jumlah kandidat baru per bulan untuk 6 bulan terakhir (bulan berjalan di akhir). */
    private List<MonthlyCount> monthlyGrowth() {
        ZoneId zone = configuredZone();
        YearMonth current = YearMonth.now(zone);
        YearMonth first = current.minusMonths(GROWTH_MONTHS - 1L);

        Map<YearMonth, Long> counts = new LinkedHashMap<>();
        for (YearMonth m = first; !m.isAfter(current); m = m.plusMonths(1)) {
            counts.put(m, 0L);
        }
        Instant since = first.atDay(1).atStartOfDay(zone).toInstant();
        for (Instant createdAt : candidates.findCreatedAtSince(since)) {
            if (createdAt == null) continue;
            YearMonth m = YearMonth.from(createdAt.atZone(zone));
            counts.computeIfPresent(m, (k, v) -> v + 1);
        }
        List<MonthlyCount> result = new ArrayList<>();
        counts.forEach((m, n) -> result.add(new MonthlyCount(m.toString(), n)));
        return result;
    }

    private ZoneId configuredZone() {
        String timezone = settings.findById(RecruitmentSetting.SINGLETON_ID)
                .map(RecruitmentSetting::getTimezone)
                .orElse("Asia/Jakarta");
        try {
            return ZoneId.of(timezone);
        } catch (DateTimeException ignored) {
            return ZoneId.of("Asia/Jakarta");
        }
    }
}
