package com.example.talentpool.config;

import com.example.talentpool.service.JobApplicationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Saat aplikasi start: lamaran yang sudah ditandai potensial (sudah di Pipeline) tapi masih di tahap Baru
 * dipindah ke tahap Screening, sama seperti yang terjadi saat HC menandai potensial sekarang.
 * Aman dijalankan berulang: setelah dipindah, lamaran tidak lagi di tahap Baru.
 */
@Component
public class PotentialStageBackfill implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(PotentialStageBackfill.class);

    private final JobApplicationService applications;

    public PotentialStageBackfill(JobApplicationService applications) {
        this.applications = applications;
    }

    @Override
    public void run(ApplicationArguments args) {
        try {
            int moved = applications.promoteExistingPotentials();
            if (moved > 0) log.info("{} lamaran potensial dipindah dari tahap Baru ke Screening", moved);
        } catch (Exception ex) {
            log.warn("Pemindahan lamaran potensial ke Screening dilewati: {}", ex.getMessage());
        }
    }
}
