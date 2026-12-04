package com.studymind.study;

import com.studymind.config.ApiException;
import com.studymind.config.Me;
import com.studymind.config.Xp;
import com.studymind.docs.Document;
import com.studymind.docs.DocumentRepository;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** "Generate from this document" actions in the Library. */
@RestController
@RequestMapping("/api/documents/{id}")
public class StudyToolsController {
    private final DocumentRepository docs;
    private final GenerationService gen;
    private final FlashcardRepository cards;
    private final QuizRepository quizzes;
    private final MindMapRepository maps;
    private final Xp xp;

    public StudyToolsController(DocumentRepository docs, GenerationService gen, FlashcardRepository cards,
                                QuizRepository quizzes, MindMapRepository maps, Xp xp) {
        this.docs = docs;
        this.gen = gen;
        this.cards = cards;
        this.quizzes = quizzes;
        this.maps = maps;
        this.xp = xp;
    }

    @PostMapping("/flashcards")
    public Map<String, Integer> flashcards(@PathVariable String id) {
        Document doc = doc(id);
        Set<String> have = cards.findByUserIdOrderByCreatedAtAsc(Me.id()).stream()
                .map(c -> c.getFront().toLowerCase()).collect(Collectors.toCollection(HashSet::new));
        int added = 0;
        for (var c : gen.flashcards(doc, 10)) {
            if (!have.add(c.front().toLowerCase())) continue;
            Flashcard f = new Flashcard();
            f.setUserId(Me.id());
            f.setDocId(doc.getId());
            f.setFront(c.front());
            f.setBack(c.back());
            cards.save(f);
            added++;
        }
        if (added == 0) throw ApiException.bad("All cards for this document are already in your deck.");
        xp.gain(Me.id(), 10, "Flashcards created");
        xp.log(Me.id(), "cards", doc.getName(), "Generated " + added + " flashcards");
        return Map.of("added", added);
    }

    @PostMapping("/quizzes")
    public Map<String, String> quiz(@PathVariable String id) {
        Document doc = doc(id);
        var draft = gen.quiz(doc, 6);
        Quiz q = new Quiz();
        q.setUserId(Me.id());
        q.setDocId(doc.getId());
        q.setSubject(doc.getSubject());
        q.setTitle(draft.title());
        q.setQuestions(draft.questions());
        quizzes.save(q);
        return Map.of("id", q.getId());
    }

    @PostMapping("/mindmap")
    public Map<String, String> mindMap(@PathVariable String id) {
        Document doc = doc(id);
        MindMap m = new MindMap();
        m.setUserId(Me.id());
        m.setDocId(doc.getId());
        m.setTitle(GenerationService.pretty(doc.getName()));
        m.setData(gen.mindMap(doc));
        maps.save(m);
        xp.gain(Me.id(), 10, "Mind map created");
        xp.log(Me.id(), "map", doc.getName(), "Made a mind map");
        return Map.of("id", m.getId());
    }

    private Document doc(String id) {
        return docs.findByIdAndUserId(id, Me.id()).orElseThrow(() -> ApiException.notFound("Document"));
    }
}
