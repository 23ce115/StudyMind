package com.studymind.plan;

import com.studymind.auth.Users;
import com.studymind.config.ApiException;
import com.studymind.config.Me;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** Onboarding data (timetable, exams, weakness ratings) and the plan explanation. */
@RestController
@RequestMapping("/api/planner")
public class PlanController {
    private final SubjectRepository subjects;
    private final TimeSlotRepository slots;
    private final ExamRepository exams;
    private final PlannerService planner;
    private final Users users;

    public PlanController(SubjectRepository subjects, TimeSlotRepository slots, ExamRepository exams, PlannerService planner, Users users) {
        this.subjects = subjects;
        this.slots = slots;
        this.exams = exams;
        this.planner = planner;
        this.users = users;
    }

    public record SlotDto(@Min(1) @Max(7) int day, @NotNull LocalTime start, @NotNull LocalTime end) {}

    public record SubjectDto(String id, @NotBlank String name, @Min(1) @Max(5) int weakness, @Min(1) @Max(40) int totalUnits,
                             @Min(0) int unitsDone, List<String> topics) {}

    public record ExamDto(String id, @NotBlank String name, @NotBlank String subject, @NotNull LocalDate date) {}

    public record Setup(@Valid List<SlotDto> slots, @Valid List<SubjectDto> subjects, @Valid List<ExamDto> exams) {}

    @GetMapping("/setup")
    public Map<String, Object> setup() {
        String me = Me.id();
        return Map.of(
                "slots", slots.findByUserIdOrderByDayAscStartAsc(me),
                "subjects", subjects.findByUserIdOrderByName(me),
                "exams", exams.findByUserIdOrderByDateAsc(me),
                "onboarded", users.current().isOnboarded());
    }

    /** Replaces the timetable, subjects and exams, then builds a fresh plan. */
    @PutMapping("/setup")
    @Transactional
    public Map<String, Object> saveSetup(@Valid @RequestBody Setup s) {
        String me = Me.id();
        if (s.slots() != null) {
            for (SlotDto d : s.slots()) {
                if (!d.end().isAfter(d.start())) throw ApiException.bad("Each free slot must end after it starts.");
            }
            slots.deleteByUserId(me);
            for (SlotDto d : s.slots()) {
                TimeSlot t = new TimeSlot();
                t.setUserId(me);
                t.setDay(d.day());
                t.setStart(d.start());
                t.setEnd(d.end());
                slots.save(t);
            }
        }
        if (s.subjects() != null) {
            Set<String> keep = new HashSet<>();
            for (SubjectDto d : s.subjects()) {
                Subject sub = subjects.findByUserIdAndNameIgnoreCase(me, d.name().trim()).orElseGet(Subject::new);
                sub.setUserId(me);
                sub.setName(d.name().trim());
                sub.setWeakness(d.weakness());
                sub.setTotalUnits(d.totalUnits());
                sub.setUnitsDone(Math.min(d.unitsDone(), d.totalUnits()));
                sub.setTopics(d.topics() == null ? new ArrayList<>() : d.topics().stream().map(String::trim).filter(x -> !x.isEmpty()).toList());
                keep.add(subjects.save(sub).getId());
            }
            subjects.findByUserIdOrderByName(me).stream().filter(x -> !keep.contains(x.getId())).forEach(subjects::delete);
        }
        if (s.exams() != null) {
            Set<String> keep = new HashSet<>();
            for (ExamDto d : s.exams()) {
                Exam e = d.id() == null ? new Exam() : exams.findByIdAndUserId(d.id(), me).orElseGet(Exam::new);
                e.setUserId(me);
                e.setName(d.name().trim());
                e.setSubject(d.subject().trim());
                e.setDate(d.date());
                keep.add(exams.save(e).getId());
            }
            exams.findByUserIdOrderByDateAsc(me).stream().filter(x -> !keep.contains(x.getId())).forEach(exams::delete);
        }
        var u = users.current();
        u.setOnboarded(true);
        users.save(u);
        int added = planner.replan(me);
        return Map.of("added", added);
    }

    /** Why the plan looks the way it does: subject scores and their factors, plus warnings. */
    @GetMapping("/insights")
    public Map<String, Object> insights() {
        Planner.Result r = planner.preview(Me.id());
        return Map.of("priorities", r.priorities(), "warnings", r.warnings(),
                "weights", Map.of("weakness", 35, "examSoon", 30, "syllabusLeft", 20, "quizScores", 10, "missedTasks", 5));
    }
}
