package com.studymind.study;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.studymind.ai.AiService;
import com.studymind.config.ApiException;
import com.studymind.docs.Chunk;
import com.studymind.docs.ChunkStore;
import com.studymind.docs.Document;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * AI study tools from a document: flashcards, quizzes and mind maps.
 * Every tool has a simple offline fallback that works without an AI key.
 */
@Service
public class GenerationService {
    private final ChunkStore chunks;
    private final AiService ai;
    private final ObjectMapper json;
    private final Random random = new Random();

    public GenerationService(ChunkStore chunks, AiService ai, ObjectMapper json) {
        this.chunks = chunks;
        this.ai = ai;
        this.json = json;
    }

    public record Card(String front, String back) {}

    // ---------------------------------------------------------------- cards
    public List<Card> flashcards(Document doc, int n) {
        List<Chunk> src = source(doc, 12);
        var out = ai.completeJson("""
                You write exam flashcards for a university student from their own notes.
                Each card tests ONE fact or concept. Cover different parts of the notes. No duplicates.
                Return JSON: {"cards": [{"front": "question, max 120 chars", "back": "answer, max 300 chars, end with (p.N)"}]}""",
                "Make " + n + " flashcards.\n\nNotes:\n" + render(src));
        if (out.isPresent()) {
            List<Card> cards = new ArrayList<>();
            out.get().path("cards").forEach(c -> {
                String f = c.path("front").asText("").trim(), b = c.path("back").asText("").trim();
                if (!f.isEmpty() && !b.isEmpty()) cards.add(new Card(f, b));
            });
            if (!cards.isEmpty()) return cards;
        }
        List<Card> offline = definitions(doc).stream().limit(n)
                .map(d -> new Card("What is " + d.term() + "?", capital(d.term()) + " " + d.rest() + " (p." + d.page() + ")"))
                .toList();
        if (offline.isEmpty()) throw ApiException.bad("Couldn't find definitions to turn into cards. Add an AI key for smarter generation.");
        return offline;
    }

    // ---------------------------------------------------------------- quiz
    public record QuizDraft(String title, List<Quiz.Question> questions) {}

    public QuizDraft quiz(Document doc, int n) {
        List<Chunk> src = source(doc, 12);
        var out = ai.completeJson("""
                You write multiple-choice exam questions for a university student from their own notes.
                Each question has exactly 4 options and one correct answer. Wrong options must be plausible.
                "why" explains the answer in one sentence and ends with the page, like (p.12).
                Return JSON: {"title": "short quiz title", "questions": [{"q": "...", "options": ["","","",""], "answer": 0, "why": "..."}]}""",
                "Write " + n + " questions.\n\nNotes:\n" + render(src));
        String fallbackTitle = doc.getSubject() + " quiz · " + pretty(doc.getName());
        if (out.isPresent()) {
            List<Quiz.Question> qs = new ArrayList<>();
            for (JsonNode q : out.get().path("questions")) {
                List<String> opts = new ArrayList<>();
                q.path("options").forEach(o -> opts.add(o.asText()));
                int ans = q.path("answer").asInt(-1);
                if (opts.size() == 4 && ans >= 0 && ans < 4 && !q.path("q").asText("").isBlank()) {
                    qs.add(shuffle(q.path("q").asText(), opts, ans, q.path("why").asText("")));
                }
            }
            if (qs.size() >= 3) return new QuizDraft(out.get().path("title").asText(fallbackTitle), qs);
        }
        List<Definition> defs = definitions(doc);
        if (defs.size() < 4) throw ApiException.bad("Not enough content for an offline quiz. Add an AI key for smarter questions.");
        List<Quiz.Question> qs = new ArrayList<>();
        for (Definition d : defs.subList(0, Math.min(n, defs.size()))) {
            List<String> others = defs.stream().map(Definition::term).filter(t -> !t.equalsIgnoreCase(d.term())).distinct()
                    .collect(Collectors.toCollection(ArrayList::new));
            Collections.shuffle(others, random);
            List<String> opts = new ArrayList<>(List.of(capital(d.term())));
            others.stream().limit(3).map(GenerationService::capital).forEach(opts::add);
            if (opts.size() < 4) continue;
            qs.add(shuffle("Which term " + d.verb() + " " + d.rest().replaceAll("\\.$", "") + "?", opts, 0,
                    capital(d.term()) + " " + d.verb() + " " + d.rest() + " (p." + d.page() + ")"));
        }
        return new QuizDraft(fallbackTitle, qs);
    }

    // ---------------------------------------------------------------- mind map
    public JsonNode mindMap(Document doc) {
        List<Chunk> src = source(doc, 14);
        var out = ai.completeJson("""
                Build a mind map of the key concepts in a student's notes.
                The root is the main topic. Use 4-7 main branches, each with 2-5 children; a child may have up to 3 children.
                Labels are at most 6 words. Add "page" (number) where a node comes from a specific page.
                Return JSON: {"label": "root topic", "children": [{"label": "...", "page": 3, "children": [...]}]}""",
                "Notes from " + doc.getName() + ":\n" + render(src));
        if (out.isPresent() && out.get().path("children").isArray() && !out.get().path("children").isEmpty()) {
            return out.get();
        }
        // Offline: one branch per page, children are the terms defined on that page.
        ObjectNode root = json.createObjectNode().put("label", pretty(doc.getName()));
        ArrayNode branches = root.putArray("children");
        Map<Integer, List<Chunk>> byPage = chunks.forDocument(doc.getId()).stream()
                .collect(Collectors.groupingBy(Chunk::page, LinkedHashMap::new, Collectors.toList()));
        List<Definition> defs = definitions(doc);
        String commonFirst = commonFirstLine(byPage);
        byPage.forEach((page, list) -> {
            if (branches.size() >= 7) return;
            String heading = list.getFirst().content().lines().map(String::trim)
                    .filter(l -> l.length() > 3 && !l.equals(commonFirst)).findFirst().orElse("Page " + page);
            ObjectNode b = branches.addObject().put("label", words(heading, 6)).put("page", page);
            ArrayNode kids = b.putArray("children");
            defs.stream().filter(d -> d.page() == page).limit(4)
                    .forEach(d -> kids.addObject().put("label", words(capital(d.term()), 6)).put("page", page));
        });
        return root;
    }

    // ---------------------------------------------------------------- helpers
    private List<Chunk> source(Document doc, int max) {
        if (!"ready".equals(doc.getStatus())) throw ApiException.bad("This document is still processing.");
        List<Chunk> src = chunks.spread(doc.getId(), max);
        if (src.isEmpty()) throw ApiException.bad("This document has no readable text.");
        return src;
    }

    private static String render(List<Chunk> src) {
        return src.stream().map(c -> "(p." + c.page() + ") " + c.content()).collect(Collectors.joining("\n\n"));
    }

    private Quiz.Question shuffle(String q, List<String> opts, int answer, String why) {
        String correct = opts.get(answer);
        List<String> shuffled = new ArrayList<>(opts);
        Collections.shuffle(shuffled, random);
        return new Quiz.Question(q, shuffled, shuffled.indexOf(correct), why);
    }

    record Definition(String term, String verb, String rest, int page) {}

    private static final Pattern DEF = Pattern.compile(
            "^(?:An? |The )?([A-Za-z][\\w\\-+/() ]{2,45}?) (is|are|refers to|means) (.{20,240})$");

    private static final java.util.Set<String> STOP = java.util.Set.of("it", "they", "this", "that", "these", "those", "there",
            "he", "she", "we", "you", "relation", "result", "example", "answer", "following", "goal", "idea", "problem");

    /** Sentences shaped like "X is ..." become offline cards and questions. */
    List<Definition> definitions(Document doc) {
        List<Definition> out = new ArrayList<>();
        java.util.Set<String> seen = new java.util.HashSet<>();
        for (Chunk c : chunks.forDocument(doc.getId())) {
            for (String s : c.content().split("(?<=[.!?])\\s+|\\n")) {
                Matcher m = DEF.matcher(s.trim());
                if (m.matches() && m.group(1).split(" ").length <= 6 && !STOP.contains(m.group(1).toLowerCase().trim())
                        && seen.add(m.group(1).toLowerCase())) {
                    out.add(new Definition(m.group(1).trim(), m.group(2), m.group(3).trim(), c.page()));
                }
            }
        }
        return out;
    }

    private static String commonFirstLine(Map<Integer, List<Chunk>> byPage) {
        Map<String, Long> counts = byPage.values().stream()
                .map(l -> l.getFirst().content().lines().findFirst().orElse("").trim())
                .collect(Collectors.groupingBy(s -> s, Collectors.counting()));
        return counts.entrySet().stream().filter(e -> e.getValue() > 1 && e.getValue() * 2 >= byPage.size())
                .map(Map.Entry::getKey).findFirst().orElse(null);
    }

    static String pretty(String fileName) {
        return fileName.replaceAll("(?i)\\.(pdf|txt|md)$", "").replace('_', ' ');
    }

    static String capital(String s) {
        return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private static String words(String s, int n) {
        String[] w = s.replaceAll("^#+\\s*", "").split("\\s+");
        return w.length <= n ? String.join(" ", w) : String.join(" ", java.util.Arrays.copyOf(w, n)) + "…";
    }
}
