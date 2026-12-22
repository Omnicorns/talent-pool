package com.example.talentpool.config;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class StaticAssetCacheFilterTest {

    @Test
    void hashedBuildFilesAreImmutable() {
        assertThat(StaticAssetCacheFilter.cacheControlFor("/main.3f9a1c2b4d5e6f70.js")).isEqualTo(StaticAssetCacheFilter.IMMUTABLE);
        assertThat(StaticAssetCacheFilter.cacheControlFor("/sarinah-talent-pool/styles.ABCDEF0123456789.css")).isEqualTo(StaticAssetCacheFilter.IMMUTABLE);
        assertThat(StaticAssetCacheFilter.cacheControlFor("/livvic-latin-400-normal.5b40a045905430bd.woff2")).isEqualTo(StaticAssetCacheFilter.IMMUTABLE);
    }

    @Test
    void unhashedAssetsAndPagesAreRevalidated() {
        for (String uri : new String[]{"/", "/index.html", "/portal", "/admin/login", "/favicon.ico", "/favicon-32.png",
                "/site.webmanifest", "/assets/images/hero-sarinah.jpg", "/assets/images/supergraphic/motif-01.png",
                "/images/sarinah.png", "/images/Danantara_Indonesia.png"}) {
            assertThat(StaticAssetCacheFilter.cacheControlFor(uri)).as(uri).isEqualTo(StaticAssetCacheFilter.REVALIDATE);
        }
    }
}
