package com.studymind.storage;

import com.studymind.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class StorageConfig {
    private static final Logger log = LoggerFactory.getLogger(StorageConfig.class);

    @Bean
    FileStorage fileStorage(AppProperties props) {
        var s = props.storage();
        if ("s3".equalsIgnoreCase(s.type())) {
            if (blank(s.bucket()) || blank(s.accessKey()) || blank(s.secretKey())) {
                throw new IllegalStateException("STORAGE_TYPE=s3 needs S3_BUCKET, S3_ACCESS_KEY and S3_SECRET_KEY.");
            }
            log.info("Storing uploads in bucket '{}'", s.bucket());
            return new S3FileStorage(s.bucket(), s.endpoint(), s.region(), s.accessKey(), s.secretKey());
        }
        log.info("Storing uploads on local disk in {}", props.uploadDir());
        return new LocalFileStorage(props.uploadDir());
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }
}
