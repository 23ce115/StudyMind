package com.studymind.stats;

import com.studymind.auth.User;
import com.studymind.auth.Users;
import com.studymind.chat.ChatRepository;
import com.studymind.config.Clock;
import com.studymind.config.Me;
import com.studymind.config.Xp;
import com.studymind.docs.Document;
import com.studymind.docs.DocumentRepository;
import com.studymind.plan.ExamController;
import com.studymind.plan.ExamRepository;
import com.studymind.plan.PlannerService;
import com.studymind.plan.Task;
import com.studymind.plan.TaskRepository;
import com.studymind.study.Flashcard;
import com.studymind.study.FlashcardRepository;
import com.studymind.study.QuizRepository;
import com.studymind.study.QuizResult;
import com.studymind.study.QuizResultRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.web.bind.annotation.*;

/** Dashboard, analytics and focus-timer minutes. */
@RestController
@RequestMapping("/api")
public class StatsController {
    private final Users users;
    private final DocumentRepository docs;
    private final ChatRepository chats;
    private final FlashcardRepository cards;
    private final QuizRepository quizzes;
    private final QuizResultRepository results;
    private final ExamRepository exams;
    private final TaskRepository tasks;
    private final StudyDayRepository days;
    private final ActivityRepository activity;
    private final PlannerService planner;
    private final Xp xp;
    private final Clock clock;

    public StatsController(Users users, DocumentRepository docs, ChatRepository chats, FlashcardRepository cards,
                           QuizRepository quizzes, QuizResultRepository results, ExamRepository exams, TaskRepository tasks,
                           StudyDayRepository days, ActivityRepository activity, PlannerService planner, Xp xp, Clock clock) {
        this.users = users;
        this.docs = docs;
        this.chats = chats;
        this.cards = cards;
        this.quizzes = quizzes;
        this.results = results;
        this.exams = exams;
        this.tasks = tasks;
        this.days = days;
        this.activity = activity;
        this.planner = planner;
        this.xp = xp;
        this.clock = clock;
    }

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard() {
        String me = Me.id();
        planner.ensureFresh(me);
        User u = users.current();
        LocalDate today = clock.today();
        Instant now = Instant.now(), weekAgo = now.minus(Duration.ofDays(7));
        List<Document> ds = docs.findByUserIdOrderByAddedAtDesc(me);
        List<Flashcard> fc = cards.findByUserIdOrderByCreatedAtAsc(me);
        List<QuizResult> rs = results.findByUserIdOrderByAtAsc(me);
        var chatList = chats.findByUserIdOrderByUpdatedAtDesc(me);
        Map<LocalDate, StudyDay> byDay = byDay(me);

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("documents", ds.size());
        stats.put("conversations", chatList.size());
        stats.put("flashcards", fc.size());
        stats.put("mastered", fc.stream().filter(c -> c.getBox() >= 4).count());
        stats.put("due", fc.stream().filter(c -> !c.getDue().isAfter(now)).count());
        stats.put("quizzes", rs.size());
        stats.put("docsWeek", ds.stream().filter(d -> d.getAddedAt().isAfter(weekAgo)).count());
        stats.put("chatsWeek", chatList.stream().filter(c -> c.getUpdatedAt().isAfter(weekAgo)).count());
        stats.put("quizAvg", rs.isEmpty() ? null : (int) Math.round(rs.stream().mapToDouble(r -> r.getScore() / (double) r.getTotal()).average().orElse(0) * 100));

        Document resume = ds.stream().filter(d -> d.getId().equals(u.getLastDocId())).findFirst().orElse(ds.isEmpty() ? null : ds.getFirst());
        Map<String, Object> resumeView = null;
        if (resume != null) {
            resumeView = new LinkedHashMap<>();
            resumeView.put("id", resume.getId());
            resumeView.put("name", resume.getName());
            resumeView.put("subject", resume.getSubject());
            resumeView.put("size", resume.getSizeMb());
            resumeView.put("pages", resume.getPages());
            resumeView.put("read", resume.getReadPages());
            resumeView.put("status", resume.getStatus());
            resumeView.put("addedAt", resume.getAddedAt());
            resumeView.put("lastAt", resume.getId().equals(u.getLastDocId()) && u.getLastDocAt() != null ? u.getLastDocAt() : resume.getAddedAt());
        }

        StudyDay t = byDay.get(today);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("stats", stats);
        out.put("xp", u.getXp());
        out.put("usage", Map.of("questionsToday", t == null ? 0 : t.getQuestions(), "questionsLimit", u.getDailyQuestions()));
        out.put("today", Map.of("minutes", t == null ? 0 : t.getMinutes(), "goalMinutes", u.getGoalMinutes()));
        out.put("streak", streak(byDay, today));
        if (resumeView != null) out.put("resume", resumeView);
        out.put("exams", exams.findByUserIdOrderByDateAsc(me).stream().filter(e -> !e.getDate().isBefore(today))
                .map(e -> ExamController.view(e, today)).toList());
        out.put("activity", activity.findTop6ByUserIdOrderByAtDesc(me));
        out.put("tasksToday", tasks.findByUserIdAndDate(me, today).stream()
                .sorted(java.util.Comparator.comparing(Task::getStart, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder()))).toList());
        out.put("onboarded", u.isOnboarded());
        return out;
    }

    public record Minutes(@Min(1) @Max(600) int minutes) {}

    @PostMapping("/study-sessions")
    public Map<String, Object> logStudy(@Valid @RequestBody Minutes m) {
        String me = Me.id();
        days.add(me, clock.today(), m.minutes(), 0);
        xp.gain(me, m.minutes(), "Focus time");
        return Map.of("ok", true);
    }

    @GetMapping("/analytics")
    public Map<String, Object> analytics() {
        String me = Me.id();
        LocalDate today = clock.today();
        Map<LocalDate, StudyDay> byDay = byDay(me);
        List<Document> ds = docs.findByUserIdOrderByAddedAtDesc(me);
        List<Flashcard> fc = cards.findByUserIdOrderByCreatedAtAsc(me);
        Map<String, String> quizTitles = new HashMap<>();
        quizzes.findByUserIdOrderByCreatedAtDesc(me).forEach(q -> quizTitles.put(q.getId(), q.getTitle()));
        List<Task> ts = tasks.findByUserIdOrderByDateAscStartAsc(me);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("minutes", IntStream.rangeClosed(-13, 0).mapToObj(i -> today.plusDays(i))
                .map(d -> Map.of("day", d.toString(), "value", byDay.containsKey(d) ? byDay.get(d).getMinutes() : 0)).toList());
        out.put("scores", results.findByUserIdOrderByAtAsc(me).stream().map(r -> Map.of(
                "at", r.getAt().toString(), "pct", Math.round(100.0 * r.getScore() / r.getTotal()),
                "title", quizTitles.getOrDefault(r.getQuizId(), "Deleted quiz"))).toList());
        out.put("boxes", IntStream.rangeClosed(1, 5).mapToObj(b -> Map.of("box", b, "count", fc.stream().filter(c -> c.getBox() == b).count())).toList());
        List<Map<String, Object>> bySubject = new ArrayList<>();
        ds.stream().map(Document::getSubject).distinct().forEach(sub -> {
            List<Document> group = ds.stream().filter(d -> d.getSubject().equals(sub)).toList();
            int pages = group.stream().mapToInt(Document::getPages).sum();
            int read = group.stream().mapToInt(Document::getReadPages).sum();
            var ids = group.stream().map(Document::getId).collect(Collectors.toSet());
            bySubject.add(Map.of("subject", sub, "pct", pages == 0 ? 0 : Math.round(100.0 * read / pages),
                    "cards", fc.stream().filter(c -> ids.contains(c.getDocId())).count()));
        });
        out.put("bySubject", bySubject);
        out.put("streak", streak(byDay, today));
        out.put("totalMinutes", byDay.values().stream().mapToInt(StudyDay::getMinutes).sum());
        out.put("tasksDone", ts.stream().filter(Task::isDone).count());
        out.put("tasksTotal", ts.size());
        return out;
    }

    private Map<LocalDate, StudyDay> byDay(String me) {
        return days.findByUserId(me).stream().collect(Collectors.toMap(StudyDay::getDay, d -> d));
    }

    private static Map<String, Object> streak(Map<LocalDate, StudyDay> byDay, LocalDate today) {
        java.util.function.Predicate<LocalDate> studied = d -> byDay.containsKey(d) && byDay.get(d).getMinutes() > 0;
        int n = 0;
        LocalDate d = studied.test(today) ? today : today.minusDays(1);
        while (studied.test(d)) {
            n++;
            d = d.minusDays(1);
        }
        LocalDate monday = today.with(DayOfWeek.MONDAY);
        List<Map<String, Object>> week = IntStream.range(0, 7).mapToObj(i -> monday.plusDays(i))
                .map(x -> Map.<String, Object>of("key", x.toString(), "done", studied.test(x))).toList();
        return Map.of("days", n, "week", week);
    }
}
