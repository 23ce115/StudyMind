package com.studymind.docs;

import com.studymind.auth.Users;
import com.studymind.config.ApiException;
import com.studymind.config.Me;
import com.studymind.config.Xp;
import com.studymind.storage.FileStorage;
import com.studymind.study.FlashcardRepository;
import java.io.IOException;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {
    private final DocumentRepository docs;
    private final IngestionService ingestion;
    private final FlashcardRepository cards;
    private final Users users;
    private final Xp xp;
    private final FileStorage storage;

    public DocumentController(DocumentRepository docs, IngestionService ingestion, FlashcardRepository cards, Users users,
                              Xp xp, FileStorage storage) {
        this.docs = docs;
        this.ingestion = ingestion;
        this.cards = cards;
        this.users = users;
        this.xp = xp;
        this.storage = storage;
    }

    @GetMapping
    public List<Document> list() {
        return docs.findByUserIdOrderByAddedAtDesc(Me.id());
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, String> upload(@RequestParam("file") MultipartFile file,
                                      @RequestParam(value = "subject", required = false) String subject) throws IOException {
        String name = file.getOriginalFilename() == null ? "notes.pdf" : Path.of(file.getOriginalFilename()).getFileName().toString();
        String lower = name.toLowerCase();
        if (!(lower.endsWith(".pdf") || lower.endsWith(".txt") || lower.endsWith(".md"))) {
            throw ApiException.bad("Upload a PDF (or a .txt / .md file).");
        }
        Document d = store(Me.id(), name, subject, file.getBytes());
        xp.gain(Me.id(), 15, "Notes uploaded");
        xp.log(Me.id(), "doc", name, "Uploaded a document");
        ingestion.ingestAsync(d.getId());
        return Map.of("id", d.getId());
    }

    /** Saves the file and creates the document row (status "processing"). */
    public Document store(String userId, String name, String subject, byte[] bytes) throws IOException {
        Document d = new Document();
        d.setUserId(userId);
        d.setName(name);
        d.setSubject(subject == null || subject.isBlank() ? guessSubject(name) : subject.trim());
        d.setSizeMb(Math.max(0.01, Math.round(bytes.length / 1e4) / 100.0));
        docs.save(d);
        String key = userId + "/" + d.getId() + "-" + name.replaceAll("[^A-Za-z0-9._-]", "_");
        storage.put(key, bytes, contentType(name).toString());
        d.setFilePath(key);
        return docs.save(d);
    }

    public record DocumentPatch(String subject, String name, Integer read) {}

    @PatchMapping("/{id}")
    public Document update(@PathVariable String id, @RequestBody DocumentPatch p) {
        Document d = get(id);
        if (p.subject() != null && !p.subject().isBlank()) d.setSubject(p.subject().trim());
        if (p.name() != null && !p.name().isBlank()) d.setName(p.name().trim());
        if (p.read() != null) d.setReadPages(Math.max(0, Math.min(d.getPages(), p.read())));
        return docs.save(d);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> delete(@PathVariable String id) throws IOException {
        Document d = get(id);
        cards.deleteByDocId(id);
        docs.delete(d);
        if (d.getFilePath() != null) storage.delete(d.getFilePath());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/open")
    public Map<String, Boolean> open(@PathVariable String id) {
        get(id);
        var u = users.current();
        u.setLastDocId(id);
        u.setLastDocAt(Instant.now());
        users.save(u);
        return Map.of("ok", true);
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<byte[]> file(@PathVariable String id) throws IOException {
        Document d = get(id);
        String safeName = d.getName().replaceAll("[\\r\\n\"]", "_");
        return ResponseEntity.ok().contentType(contentType(d.getName()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + safeName + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .body(storage.get(d.getFilePath()));
    }

    static MediaType contentType(String name) {
        return name.toLowerCase().endsWith(".pdf") ? MediaType.APPLICATION_PDF : new MediaType("text", "plain", java.nio.charset.StandardCharsets.UTF_8);
    }

    Document get(String id) {
        return docs.findByIdAndUserId(id, Me.id()).orElseThrow(() -> ApiException.notFound("Document"));
    }

    static String guessSubject(String name) {
        String n = name.toLowerCase();
        String[][] map = {{"dbms", "DBMS"}, {"database", "DBMS"}, {"sql", "DBMS"}, {"os", "OS"}, {"operating", "OS"},
                {"ml", "ML"}, {"machine", "ML"}, {"cloud", "Cloud"}, {"ai", "AI"}, {"mad", "MAD"}, {"android", "MAD"},
                {"algo", "Algorithms"}, {"graph", "Algorithms"}};
        for (String[] m : map) if (n.matches("(^|.*[^a-z])" + m[0] + ".*")) return m[1];
        return "Others";
    }
}
