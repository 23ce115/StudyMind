package com.studymind.storage;

import java.io.IOException;

/** Where uploaded notes are kept: local disk for the demo, S3-compatible storage (Cloudflare R2) in production. */
public interface FileStorage {
    void put(String key, byte[] bytes, String contentType) throws IOException;

    byte[] get(String key) throws IOException;

    void delete(String key) throws IOException;
}
