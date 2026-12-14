package com.example.talentpool.dto;

import java.util.List;
import java.util.UUID;

/**
 * Sebaran kandidat Talent Pool untuk grafik demografi di Ringkasan.
 * Tiap grafik dihitung dengan semua filter kecuali filter miliknya sendiri, jadi pilihan lain di grafik itu tetap terlihat.
 */
public record DemographicsResponse(
        long total,
        List<Bucket> education,
        List<Bucket> area,
        List<Bucket> age,
        List<Bucket> gender,
        List<Bucket> university,
        List<Integer> years,
        List<String> categories,
        List<JobOption> jobs,
        /** Semua area dan universitas (urut jumlah kandidat terbanyak) untuk pilihan filter. */
        List<String> areaOptions,
        List<String> universityOptions
) {
    public record Bucket(String label, long count) {
    }

    public record JobOption(UUID id, String title, String department, String status) {
    }
}
