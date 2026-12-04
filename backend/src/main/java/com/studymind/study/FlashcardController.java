package com.studymind.study;

import com.studymind.config.ApiException;
import com.studymind.config.Me;
import com.studymind.config.Xp;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Flashcards with Leitner-box spaced repetition: 1 = daily ... 5 = every two weeks. */
@RestController
@RequestMapping("/api/flashcards")
public class FlashcardController {
    static final int[] BOX_DAYS = {0, 0, 1, 2, 4, 7, 14};

    private final FlashcardRepository cards;
    private final Xp xp;

    public FlashcardController(FlashcardRepository cards, Xp xp) {
        this.cards = cards;
        this.xp = xp;
    }

    @GetMapping
    public List<Flashcard> list() {
        return cards.findByUserIdOrderByCreatedAtAsc(Me.id());
    }

    public record NewCard(@NotBlank String front, @NotBlank String back, String docId) {}

    @PostMapping
    public Flashcard add(@Valid @RequestBody NewCard b) {
        Flashcard c = new Flashcard();
        c.setUserId(Me.id());
        c.setFront(b.front().trim());
        c.setBack(b.back().trim());
        c.setDocId(b.docId() == null || b.docId().isBlank() ? null : b.docId());
        return cards.save(c);
    }

    public record CardPatch(String front, String back) {}

    @PatchMapping("/{id}")
    public Flashcard update(@PathVariable String id, @RequestBody CardPatch p) {
        Flashcard c = find(id);
        if (p.front() != null && !p.front().isBlank()) c.setFront(p.front().trim());
        if (p.back() != null && !p.back().isBlank()) c.setBack(p.back().trim());
        return cards.save(c);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        cards.delete(find(id));
        return ResponseEntity.noContent().build();
    }

    public record Review(boolean knew) {}

    @PostMapping("/{id}/review")
    public Map<String, Object> review(@PathVariable String id, @RequestBody Review r) {
        Flashcard c = find(id);
        boolean mastered = r.knew() && c.getBox() == 4;
        c.setBox(r.knew() ? Math.min(5, c.getBox() + 1) : 1);
        c.setDue(Instant.now().plus(Duration.ofDays(BOX_DAYS[c.getBox()])));
        c.setReviewedAt(Instant.now());
        cards.save(c);
        xp.gain(Me.id(), r.knew() ? 3 : 1, r.knew() ? "Card recalled" : "Card reviewed");
        return Map.of("mastered", mastered, "box", c.getBox(), "due", c.getDue());
    }

    private Flashcard find(String id) {
        return cards.findByIdAndUserId(id, Me.id()).orElseThrow(() -> ApiException.notFound("Flashcard"));
    }
}
