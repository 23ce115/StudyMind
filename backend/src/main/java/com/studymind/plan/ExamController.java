package com.studymind.plan;

import com.studymind.config.ApiException;
import com.studymind.config.Clock;
import com.studymind.config.Me;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/exams")
public class ExamController {
    private final ExamRepository exams;
    private final PlannerService planner;
    private final Clock clock;

    public ExamController(ExamRepository exams, PlannerService planner, Clock clock) {
        this.exams = exams;
        this.planner = planner;
        this.clock = clock;
    }

    /** Exams with "left" = days until the exam, like the frontend's sample data. */
    public static Map<String, Object> view(Exam e, LocalDate today) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("name", e.getName());
        m.put("subject", e.getSubject());
        m.put("date", e.getDate().toString());
        m.put("left", ChronoUnit.DAYS.between(today, e.getDate()));
        return m;
    }

    @GetMapping
    public List<Map<String, Object>> list() {
        return exams.findByUserIdOrderByDateAsc(Me.id()).stream().map(e -> view(e, clock.today())).toList();
    }

    public record NewExam(@NotBlank String name, @NotBlank String subject, @NotNull LocalDate date) {}

    @PostMapping
    public Map<String, Object> add(@Valid @RequestBody NewExam b) {
        Exam e = new Exam();
        e.setUserId(Me.id());
        e.setName(b.name().trim());
        e.setSubject(b.subject().trim());
        e.setDate(b.date());
        exams.save(e);
        planner.ensureSubjectsForExams(Me.id());
        return view(e, clock.today());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        exams.delete(exams.findByIdAndUserId(id, Me.id()).orElseThrow(() -> ApiException.notFound("Exam")));
        return ResponseEntity.noContent().build();
    }
}
