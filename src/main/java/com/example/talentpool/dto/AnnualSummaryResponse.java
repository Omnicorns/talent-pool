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
        List<MonthPoint> monthly,
        /** Kategori (departemen) lowongan di tahun itu, untuk filter. */
        List<String> categories,
        /** Status lamaran saat ini (tahap, atau WITHDRAWN) untuk lamaran yang masuk di tahun itu. Urut sesuai tahap. */
        java.util.Map<String, Long> stageTotals
) {
    public record JobOption(UUID id, String title, String department, String status, int openings) {
    }

    /**
     * month = "YYYY-MM". candidates/applications = kandidat bergabung dan lamaran masuk bulan itu;
     * screening..rejected = lamaran yang dipindah ke tahap itu pada bulan itu (dari riwayat lamaran).
     */
    public record MonthPoint(String month, long candidates, long applications,
                             long screening, long assessment, long interview, long offer, long hired, long rejected) {
    }
}
