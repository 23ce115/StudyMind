package com.studymind.storage;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/** Keeps files under UPLOAD_DIR. Older rows that hold an absolute path still work. */
public class LocalFileStorage implements FileStorage {
    private final Path root;

    public LocalFileStorage(String dir) {
        this.root = Path.of(dir).toAbsolutePath().normalize();
    }

    private Path resolve(String key) {
        Path p = root.resolve(key).normalize();
        if (!Path.of(key).isAbsolute() && !p.startsWith(root)) throw new IllegalArgumentException("Bad file key");
        return p;
    }

    @Override
    public void put(String key, byte[] bytes, String contentType) throws IOException {
        Path p = resolve(key);
        Files.createDirectories(p.getParent());
        Files.write(p, bytes);
    }

    @Override
    public byte[] get(String key) throws IOException {
        return Files.readAllBytes(resolve(key));
    }

    @Override
    public void delete(String key) throws IOException {
        Files.deleteIfExists(resolve(key));
    }
}
