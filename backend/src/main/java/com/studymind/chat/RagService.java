package com.studymind.chat;

import com.fasterxml.jackson.databind.JsonNode;
import com.studymind.ai.AiService;
import com.studymind.docs.Chunk;
import com.studymind.docs.ChunkStore;
import com.studymind.docs.Document;
import com.studymind.docs.DocumentRepository;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/** Retrieval-augmented answers from the student's own notes, with page citations. */
@Service
public class RagService {
    private final ChunkStore chunks;
    private final DocumentRepository docs;
    private final AiService ai;

    public RagService(ChunkStore chunks, DocumentRepository docs, AiService ai) {
        this.chunks = chunks;
        this.docs = docs;
        this.ai = ai;
    }

    static final String SYSTEM = """
            You are StudyMind, a friendly study assistant for a university student.
            Answer ONLY from the numbered sources, which are excerpts of the student's own notes.
            If the sources do not contain the answer, say so in one sentence and suggest what to search for.
            Be clear and exam-focused. Use short paragraphs or "• " bullets separated by newlines.
            Return JSON: {"heading": "<= 60 chars, the key takeaway", "body": "the answer",
            "example": null or {"label": "short label with page", "code": "a formula, schema or short example", "explanation": "one sentence"},
            "sources": [numbers of the sources you used]}
            Only include "example" when a source has a concrete example, formula or definition worth showing.""";

    /** Finds the most relevant chunks: vector search + keyword search, fused. */
    public List<Chunk> retrieve(String userId, String docId, String question, int k) {
        List<List<Chunk>> ranked = new ArrayList<>();
        ai.embed(List.of(question)).ifPresent(v -> ranked.add(chunks.vectorSearch(userId, docId, v.getFirst(), k * 2)));
        ranked.add(chunks.keywordSearch(userId, docId, question, k * 2));
        return ChunkStore.fuse(k, ranked);
    }

    public Message answer(String userId, Chat chat, String question, List<Message> history) {
        List<Document> ready = docs.findByUserIdOrderByAddedAtDesc(userId).stream().filter(d -> "ready".equals(d.getStatus())).toList();
        if (ready.isEmpty()) {
            return reply(null, "Upload a PDF in the Library first. I answer only from your own notes, with page numbers.", null, null);
        }
        Document summaryDoc = summaryTarget(question, chat.getDocId(), ready);
        List<Chunk> found = summaryDoc != null
                ? chunks.spread(summaryDoc.getId(), 14)
                : retrieve(userId, chat.getDocId(), question, 6);
        if (found.isEmpty()) {
            String scope = ready.stream().filter(d -> d.getId().equals(chat.getDocId())).map(Document::getName).findFirst()
                    .map(n -> "I couldn't find that in " + n + ". This chat only searches that file: start a new chat to search your whole library.")
                    .orElse("I couldn't find that in your notes. Try different words, or ask about a topic covered in your uploaded PDFs.");
            return reply(null, scope, null, null);
        }

        StringBuilder sources = new StringBuilder();
        for (int i = 0; i < found.size(); i++) {
            sources.append("[").append(i + 1).append("] (").append(found.get(i).cite()).append(")\n")
                    .append(found.get(i).content()).append("\n\n");
        }
        String past = history.stream().filter(m -> m.getRole() != null && !"intro".equals(m.getKind()))
                .skip(Math.max(0, history.size() - 6))
                .map(m -> ("user".equals(m.getRole()) ? "Student: " + m.getText() : "You: " + (m.getHeading() == null ? "" : m.getHeading() + ". ") + m.getBody()))
                .collect(Collectors.joining("\n"));
        String prompt = (past.isBlank() ? "" : "Conversation so far:\n" + past + "\n\n")
                + "Sources:\n" + sources
                + (summaryDoc != null ? "Task: summarise " + summaryDoc.getName() + " as 5-8 exam-focused bullets.\n" : "")
                + "Question: " + question;

        return ai.completeJson(SYSTEM, prompt)
                .map(j -> fromAi(j, found))
                .orElseGet(() -> summaryDoc != null ? offlineSummary(summaryDoc, found) : offlineAnswer(question, found));
    }

    private Message fromAi(JsonNode j, List<Chunk> found) {
        Set<Integer> used = new LinkedHashSet<>();
        j.path("sources").forEach(n -> {
            if (n.canConvertToInt() && n.asInt() >= 1 && n.asInt() <= found.size()) used.add(n.asInt());
        });
        if (used.isEmpty()) used.add(1);
        List<Chunk> cited = used.stream().map(i -> found.get(i - 1)).toList();
        Map<String, Object> snippet = null;
        JsonNode ex = j.path("example");
        if (ex.isObject() && ex.hasNonNull("code") && !ex.path("code").asText().isBlank()) {
            snippet = new LinkedHashMap<>();
            snippet.put("label", ex.path("label").asText("From your notes"));
            snippet.put("code", ex.path("code").asText());
            snippet.put("explanation", ex.path("explanation").asText(""));
        }
        String heading = j.path("heading").asText("");
        return reply(heading.isBlank() ? null : heading, j.path("body").asText(""), snippet, citation(cited));
    }

    /** No AI available: quote the most relevant sentences from the best chunks. */
    private Message offlineAnswer(String question, List<Chunk> found) {
        Set<String> words = Arrays.stream(question.toLowerCase().split("[^a-z0-9]+")).filter(w -> w.length() > 3).collect(Collectors.toSet());
        List<Chunk> top = found.subList(0, Math.min(2, found.size()));
        record Scored(int order, String text, long hits) {}
        List<Scored> sentences = new ArrayList<>();
        int order = 0;
        for (Chunk c : top) {
            for (String s : c.content().split("(?<=[.!?])\\s+|\\n")) {
                if (s.isBlank() || !s.trim().matches(".*[.!?]$")) continue;
                long hits = words.stream().filter(s.toLowerCase()::contains).count();
                sentences.add(new Scored(order++, s.trim(), hits));
            }
        }
        String body = sentences.stream().sorted(Comparator.comparingLong(Scored::hits).reversed()).limit(3)
                .sorted(Comparator.comparingInt(Scored::order)).map(Scored::text).collect(Collectors.joining(" "));
        return reply("From your notes", body + "\n\n(Offline mode: add an AI key for written explanations.)", null, citation(top));
    }

    private Message offlineSummary(Document doc, List<Chunk> found) {
        String body = found.stream().collect(Collectors.groupingBy(Chunk::page, LinkedHashMap::new, Collectors.toList()))
                .values().stream().limit(8)
                .map(list -> "• " + firstSentence(list.getFirst().content()) + " (p." + list.getFirst().page() + ")")
                .collect(Collectors.joining("\n"));
        return reply("Summary of " + doc.getName(), body, null, doc.getName() + ", " + doc.getPages() + " pages");
    }

    static String firstSentence(String s) {
        String line = s.lines().filter(l -> l.trim().length() > 20).findFirst().orElse(s).trim();
        int dot = line.indexOf(". ");
        return dot > 20 ? line.substring(0, dot + 1) : (line.length() > 180 ? line.substring(0, 177) + "…" : line);
    }

    private static String citation(List<Chunk> cited) {
        Map<String, Set<Integer>> pages = new LinkedHashMap<>();
        cited.forEach(c -> pages.computeIfAbsent(c.docName(), k -> new java.util.TreeSet<>()).add(c.page()));
        return pages.entrySet().stream()
                .map(e -> e.getKey() + ", " + e.getValue().stream().map(p -> "p." + p).collect(Collectors.joining(", ")))
                .collect(Collectors.joining("; "));
    }

    private static Document summaryTarget(String q, String chatDocId, List<Document> ready) {
        String t = q.toLowerCase();
        if (!t.contains("summar")) return null;
        return ready.stream().filter(d -> t.contains(d.getName().toLowerCase())).findFirst()
                .or(() -> ready.stream().filter(d -> d.getId().equals(chatDocId)).findFirst())
                .orElse(null);
    }

    private static Message reply(String heading, String body, Map<String, Object> snippet, String citation) {
        Message m = new Message();
        m.setRole("assistant");
        m.setKind("synthesis");
        m.setHeading(heading);
        m.setBody(body);
        m.setSnippet(snippet);
        m.setCitation(citation);
        return m;
    }

}
