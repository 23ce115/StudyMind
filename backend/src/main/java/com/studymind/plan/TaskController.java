package com.studymind.plan;

import com.studymind.config.ApiException;
import com.studymind.config.Clock;
import com.studymind.config.Me;
import com.studymind.config.Xp;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {
    private final TaskRepository tasks;
    private final PlannerService planner;
    private final Xp xp;
    private final Clock clock;

    public TaskController(TaskRepository tasks, PlannerService planner, Xp xp, Clock clock) {
        this.tasks = tasks;
        this.planner = planner;
        this.xp = xp;
        this.clock = clock;
    }

    @GetMapping
    public List<Task> list() {
        planner.ensureFresh(Me.id());
        return tasks.findByUserIdOrderByDateAscStartAsc(Me.id());
    }

    public record NewTask(@NotBlank String title, String subject, @NotNull LocalDate date) {}

    @PostMapping
    public Task add(@Valid @RequestBody NewTask b) {
        Task t = new Task();
        t.setUserId(Me.id());
        t.setTitle(b.title().trim());
        t.setSubject(b.subject() == null || b.subject().isBlank() ? null : b.subject().trim());
        t.setDate(b.date());
        return tasks.save(t);
    }

    public record TaskPatch(Boolean done, String title, LocalDate date, String subject) {}

    @PatchMapping("/{id}")
    public Task update(@PathVariable String id, @RequestBody TaskPatch p) {
        Task t = find(id);
        if (p.done() != null && p.done() != t.isDone()) {
            t.setDone(p.done());
            planner.onTaskToggled(Me.id(), t, p.done());
            if (p.done()) {
                xp.gain(Me.id(), 10, "Task done");
                xp.log(Me.id(), "task", t.getTitle(), "Finished a study task");
            }
        }
        if (p.title() != null && !p.title().isBlank()) t.setTitle(p.title().trim());
        if (p.date() != null) t.setDate(p.date());
        if (p.subject() != null) t.setSubject(p.subject().isBlank() ? null : p.subject());
        return tasks.save(t);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        tasks.delete(find(id));
        return ResponseEntity.noContent().build();
    }

    /** "Plan for my exams": rebuilds the plan from today. */
    @PostMapping("/auto-plan")
    public Map<String, Integer> autoPlan() {
        return Map.of("added", planner.replan(Me.id()));
    }

    private Task find(String id) {
        return tasks.findByIdAndUserId(id, Me.id()).orElseThrow(() -> ApiException.notFound("Task"));
    }
}
