package com.studymind.plan;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.studymind.ai.AiService;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * Turns planner blocks into concrete tasks ("Revise normalization: 15 flashcards").
 * The AI only writes the wording; what to study and when is decided by {@link Planner}.
 */
@Service
public class TaskWriter {
    private final AiService ai;
    private final ObjectMapper json;

    public TaskWriter(AiService ai, ObjectMapper json) {
        this.ai = ai;
        this.json = json;
    }

    public record Text(String title, String detail) {}

    static String key(Planner.Block b) {
        return b.subject() + "|" + b.kind() + "|" + b.unit() + "|" + b.topic();
    }

    /** Returns a title for every distinct block key. Docs: subject -> document names, used as hints. */
    public Map<String, Text> write(List<Planner.Block> blocks, Map<String, List<String>> docs) {
        Map<String, Planner.Block> unique = new LinkedHashMap<>();
        blocks.forEach(b -> unique.putIfAbsent(key(b), b));
        Map<String, Text> out = new HashMap<>();
        unique.forEach((k, b) -> out.put(k, fallback(b)));
        if (unique.isEmpty() || !ai.enabled()) return out;

        ArrayNode items = json.createArrayNode();
        unique.values().stream().limit(80).forEach(b -> items.addObject()
                .put("key", key(b)).put("subject", b.subject()).put("kind", b.kind().name())
                .put("topic", b.topic()).put("minutes", b.minutes()).put("exam", b.exam())
                .putPOJO("notes", docs.getOrDefault(b.subject().toLowerCase(), List.of())));
        ai.completeJson("""
                You turn study-plan blocks into short, specific, motivating tasks for a university student.
                Kinds: LEARN = first study of the topic, REVISE = spaced revision of a topic already learned,
                PRACTICE = practice questions or a mock test, BUFFER = final full revision the day before the exam.
                Make each title concrete (what to do and how much), max 70 characters, and do not repeat the subject name.
                Mention one of the student's note files in "detail" when it fits.
                Examples: "Learn normalization: notes p.1-10 + 5 flashcards", "Revise deadlocks: 15 flashcards from memory".
                Return JSON: {"tasks": [{"key": "<same key>", "title": "...", "detail": "one short sentence"}]}""",
                items.toString()).ifPresent(j -> {
            for (JsonNode t : j.path("tasks")) {
                String k = t.path("key").asText();
                String title = t.path("title").asText("").trim();
                if (out.containsKey(k) && !title.isEmpty()) {
                    out.put(k, new Text(title.length() > 200 ? title.substring(0, 200) : title, t.path("detail").asText(null)));
                }
            }
        });
        return out;
    }

    static Text fallback(Planner.Block b) {
        String topic = b.topic();
        return switch (b.kind()) {
            case LEARN -> new Text("Learn " + topic + ": read notes, make 5 flashcards",
                    "First pass. Write a 5-line summary at the end.");
            case REVISE -> new Text("Revise " + topic + ": 15 flashcards from memory",
                    "Spaced revision. Say answers out loud before flipping.");
            case PRACTICE -> "Mixed practice".equals(topic)
                    ? new Text("Mixed practice: 10 quiz questions", "Generate a quiz from your notes and review mistakes.")
                    : new Text("Practice test for " + (b.exam() == null ? b.subject() : b.exam()), "Timed, closed book. Mark weak topics.");
            case BUFFER -> new Text("Full revision before " + (b.exam() == null ? "the exam" : b.exam()),
                    "Skim every unit's summary and redo wrong quiz answers.");
        };
    }
}
