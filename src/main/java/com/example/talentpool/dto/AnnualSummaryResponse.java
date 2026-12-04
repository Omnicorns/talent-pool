package com.example.talentpool.dto;

import java.util.List;
import java.util.UUID;

/**
 * Rekap tahunan di halaman Ringkasan: filter tahun dan lowongan, angka utama, dan tren per bulan.
 * Filter lowongan berlaku untuk lowongan dibuka, jumlah posisi, pelamar, dan diterima;
 * jumlah kandidat talent pool tidak terikat lowongan.
 */
public record AnnualSummaryResponse(
        int year,
        List<Integer> years,
        List<JobOption> jobs,
        long talentPoolCandidates,
        long openJobs,
        long openPositions,
        long applicants,
        long applications,
        long hired,
        List<MonthPoint> monthly
) {
    public record JobOption(UUID id, String title, String department, String status, int openings) {
    }

    /** month = "YYYY-MM". */
    public record MonthPoint(String month, long candidates, long applications) {
    }
}
