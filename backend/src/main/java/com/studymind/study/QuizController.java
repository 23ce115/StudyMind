package com.studymind.study;

import com.studymind.config.ApiException;
import com.studymind.config.Me;
import com.studymind.config.Xp;
import com.studymind.plan.PlannerService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/quizzes")
public class QuizController {
    private final QuizRepository quizzes;
    private final QuizResultRepository results;
    private final PlannerService planner;
    private final Xp xp;

    public QuizController(QuizRepository quizzes, QuizResultRepository results, PlannerService planner, Xp xp) {
        this.quizzes = quizzes;
        this.results = results;
        this.planner = planner;
        this.xp = xp;
    }

    @GetMapping
    public List<Map<String, Object>> list() {
        Map<String, List<QuizResult>> byQuiz = results.findByUserIdOrderByAtAsc(Me.id()).stream()
                .collect(Collectors.groupingBy(QuizResult::getQuizId));
        return quizzes.findByUserIdOrderByCreatedAtDesc(Me.id()).stream().map(q -> {
            List<QuizResult> rs = byQuiz.getOrDefault(q.getId(), List.of());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", q.getId());
            m.put("title", q.getTitle());
            m.put("docId", q.getDocId());
            m.put("subject", q.getSubject());
            m.put("questions", q.getQuestions());
            m.put("createdAt", q.getCreatedAt());
            m.put("attempts", rs.size());
            m.put("best", rs.stream().mapToDouble(r -> r.getScore() / (double) r.getTotal()).max().stream().boxed().findFirst().orElse(null));
            return m;
        }).toList();
    }

    @GetMapping("/{id}")
    public Quiz get(@PathVariable String id) {
        return find(id);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        quizzes.delete(find(id));
        return ResponseEntity.noContent().build();
    }

    public record Answers(List<Integer> answers) {}

    /** Scores a quiz. Low scores raise the subject's priority and rebuild the plan. */
    @PostMapping("/{id}/results")
    public QuizResult submit(@PathVariable String id, @RequestBody Answers a) {
        Quiz q = find(id);
        List<Quiz.Question> qs = q.getQuestions();
        int score = 0;
        for (int i = 0; i < qs.size(); i++) {
            Integer given = a.answers() != null && i < a.answers().size() ? a.answers().get(i) : null;
            if (given != null && given == qs.get(i).answer()) score++;
        }
        QuizResult r = new QuizResult();
        r.setUserId(Me.id());
        r.setQuizId(id);
        r.setSubject(q.getSubject());
        r.setScore(score);
        r.setTotal(qs.size());
        results.save(r);
        xp.gain(Me.id(), score * 10, "Quiz: " + score + " correct");
        xp.log(Me.id(), "quiz", q.getTitle(), "Scored " + score + " / " + qs.size());
        if (q.getSubject() != null && score < 0.6 * qs.size()) planner.replan(Me.id());
        return r;
    }

    private Quiz find(String id) {
        return quizzes.findByIdAndUserId(id, Me.id()).orElseThrow(() -> ApiException.notFound("Quiz"));
    }
}
