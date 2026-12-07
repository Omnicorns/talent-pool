-- Lowongan yang terbuka untuk penyandang disabilitas.
ALTER TABLE job_listings ADD COLUMN IF NOT EXISTS disability_friendly boolean NOT NULL DEFAULT false;
