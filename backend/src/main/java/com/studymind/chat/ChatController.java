package com.studymind.chat;

import com.studymind.auth.User;
import com.studymind.auth.Users;
import com.studymind.config.ApiException;
import com.studymind.config.Clock;
import com.studymind.config.Me;
import com.studymind.config.Xp;
import com.studymind.docs.DocumentRepository;
import com.studymind.stats.StudyDay;
import com.studymind.stats.StudyDayRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/chats")
public class ChatController {
    private final ChatRepository chats;
    private final MessageRepository messages;
    private final DocumentRepository docs;
    private final StudyDayRepository days;
    private final RagService rag;
    private final Users users;
    private final Xp xp;
    private final Clock clock;

    public ChatController(ChatRepository chats, MessageRepository messages, DocumentRepository docs, StudyDayRepository days,
                          RagService rag, Users users, Xp xp, Clock clock) {
        this.chats = chats;
        this.messages = messages;
        this.docs = docs;
        this.days = days;
        this.rag = rag;
        this.users = users;
        this.xp = xp;
        this.clock = clock;
    }

    @GetMapping
    public List<Chat> list() {
        return chats.findByUserIdOrderByUpdatedAtDesc(Me.id());
    }

    public record NewChat(String title, String docId) {}

    @PostMapping
    @Transactional
    public Map<String, String> create(@RequestBody(required = false) NewChat body) {
        NewChat b = body == null ? new NewChat(null, null) : body;
        var doc = b.docId() == null ? null : docs.findByIdAndUserId(b.docId(), Me.id()).orElseThrow(() -> ApiException.notFound("Document"));
        Chat c = new Chat();
        c.setUserId(Me.id());
        c.setTitle(b.title() == null || b.title().isBlank() ? "New chat" : b.title().trim());
        c.setDocId(doc == null ? null : doc.getId());
        chats.save(c);
        Message intro = new Message();
        intro.setChatId(c.getId());
        intro.setRole("assistant");
        intro.setKind("intro");
        intro.setText(doc != null
                ? "I've indexed " + doc.getName() + " (" + doc.getPages() + " pages). Ask me to explain a concept, compare ideas, or quiz you."
                : "Ask anything about your library. I answer only from your documents and cite the page.");
        messages.save(intro);
        return Map.of("id", c.getId());
    }

    @GetMapping("/{id}")
    public Map<String, Object> get(@PathVariable String id) {
        Chat c = find(id);
        return Map.of("chat", c, "messages", messages.findByChatIdOrderByCreatedAtAsc(id));
    }

    public record Rename(@NotBlank String title) {}

    @PatchMapping("/{id}")
    public Chat rename(@PathVariable String id, @Valid @RequestBody Rename r) {
        Chat c = find(id);
        c.setTitle(r.title().trim());
        return chats.save(c);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        chats.delete(find(id));
        return ResponseEntity.noContent().build();
    }

    public record Ask(@NotBlank String text) {}

    @PostMapping("/{id}/messages")
    public Message send(@PathVariable String id, @Valid @RequestBody Ask ask) {
        Chat c = find(id);
        User u = users.current();
        var today = clock.today();
        int asked = days.findById(new StudyDay.Key(u.getId(), today)).map(StudyDay::getQuestions).orElse(0);
        if (asked >= u.getDailyQuestions()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "You've used all " + u.getDailyQuestions() + " questions for today. Raise the limit in Settings.");
        }
        List<Message> history = messages.findByChatIdOrderByCreatedAtAsc(id);

        Message q = new Message();
        q.setChatId(id);
        q.setRole("user");
        q.setText(ask.text().trim());
        messages.save(q);
        if ("New chat".equals(c.getTitle())) c.setTitle(q.getText().length() > 48 ? q.getText().substring(0, 45) + "…" : q.getText());
        c.setUpdatedAt(Instant.now());
        chats.save(c);
        days.add(u.getId(), today, 0, 1);
        xp.log(u.getId(), "chat", c.getTitle(), "You asked a question");

        Message a = rag.answer(u.getId(), c, q.getText(), history);
        a.setChatId(id);
        a.setCreatedAt(Instant.now().plusMillis(1));
        messages.save(a);
        xp.gain(u.getId(), 5, "Question asked");
        return a;
    }

    private Chat find(String id) {
        return chats.findByIdAndUserId(id, Me.id()).orElseThrow(() -> ApiException.notFound("Chat"));
    }
}
