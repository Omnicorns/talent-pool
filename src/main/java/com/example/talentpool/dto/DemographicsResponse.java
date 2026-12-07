package com.example.talentpool.dto;

import java.util.List;

/** Sebaran kandidat Talent Pool untuk grafik demografi di Ringkasan. */
public record DemographicsResponse(
        long total,
        List<Bucket> education,
        List<Bucket> area,
        List<Bucket> age,
        List<Bucket> gender,
        List<Bucket> university
) {
    public record Bucket(String label, long count) {
    }
}
