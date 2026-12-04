package com.studymind.docs;

import com.studymind.ai.AiService;
import com.studymind.storage.FileStorage;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

/** Upload pipeline: PDF -> page text -> chunks -> embeddings. Runs in the background. */
@Service
public class IngestionService {
    private static final Logger log = LoggerFactory.getLogger(IngestionService.class);

    private final DocumentRepository docs;
    private final ChunkStore chunks;
    private final AiService ai;
    private final FileStorage storage;

    public IngestionService(DocumentRepository docs, ChunkStore chunks, AiService ai, FileStorage storage) {
        this.docs = docs;
        this.chunks = chunks;
        this.ai = ai;
        this.storage = storage;
    }

    @Async
    public void ingestAsync(String documentId) {
        ingest(documentId);
    }

    public void ingest(String documentId) {
        Document doc = docs.findById(documentId).orElse(null);
        if (doc == null) return;
        try {
            byte[] bytes = storage.get(doc.getFilePath());
            List<String> pages = doc.getName().toLowerCase().endsWith(".pdf")
                    ? PdfText.pages(bytes)
                    : splitTextPages(new String(bytes, java.nio.charset.StandardCharsets.UTF_8));
            doc.setPages(pages.size());

            List<Long> ids = new ArrayList<>();
            List<String> texts = new ArrayList<>();
            for (int p = 0; p < pages.size(); p++) {
                int idx = 0;
                for (String c : PdfText.chunk(pages.get(p), 1100, 150)) {
                    ids.add(chunks.insert(doc.getId(), doc.getUserId(), p + 1, idx++, c));
                    texts.add(c);
                }
            }
            if (texts.isEmpty()) {
                fail(doc, "No text found. Is this a scanned PDF? Try one with selectable text.");
                return;
            }
            ai.embed(texts).ifPresent(vectors -> {
                for (int i = 0; i < vectors.size(); i++) chunks.setEmbedding(ids.get(i), vectors.get(i));
            });
            doc.setStatus("ready");
            doc.setError(null);
            docs.save(doc);
            log.info("Indexed {}: {} pages, {} chunks", doc.getName(), pages.size(), texts.size());
        } catch (Exception e) {
            log.warn("Could not process {}", doc.getName(), e);
            fail(doc, "Could not read this file: " + e.getMessage());
        }
    }

    private void fail(Document doc, String why) {
        doc.setStatus("failed");
        doc.setError(why);
        docs.save(doc);
    }

    /** Plain-text uploads: every ~3000 characters counts as a "page". */
    private static List<String> splitTextPages(String text) {
        List<String> pages = new ArrayList<>();
        for (int i = 0; i < text.length(); i += 3000) pages.add(text.substring(i, Math.min(text.length(), i + 3000)));
        return pages;
    }
}
