package com.studymind.plan;

import com.studymind.auth.User;
import com.studymind.auth.UserRepository;
import com.studymind.config.Clock;
import com.studymind.docs.DocumentRepository;
import com.studymind.study.QuizResult;
import com.studymind.study.QuizResultRepository;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Loads planner inputs from the database, runs {@link Planner}, and saves the result as tasks. */
@Service
public class PlannerService {
    private static final Logger log = LoggerFactory.getLogger(PlannerService.class);

    private final SubjectRepository subjects;
    private final TimeSlotRepository slots;
    private final ExamRepository exams;
    private final TaskRepository tasks;
    private final QuizResultRepository results;
    private final DocumentRepository docs;
    private final UserRepository users;
    private final TaskWriter writer;
    private final Clock clock;

    public PlannerService(SubjectRepository subjects, TimeSlotRepository slots, ExamRepository exams, TaskRepository tasks,
                          QuizResultRepository results, DocumentRepository docs, UserRepository users, TaskWriter writer, Clock clock) {
        this.subjects = subjects;
        this.slots = slots;
        this.exams = exams;
        this.tasks = tasks;
        this.results = results;
        this.docs = docs;
        this.users = users;
        this.writer = writer;
        this.clock = clock;
    }

    /** Runs the planner without saving anything, for the "why this plan" panel. */
    public Planner.Result preview(String userId) {
        LocalDate today = clock.today();
        Set<String> busy = tasks.findByUserIdOrderByDateAscStartAsc(userId).stream()
                .filter(t -> t.getStart() != null && !t.getDate().isBefore(today) && (t.isDone() || !t.isAuto()))
                .map(t -> t.getDate() + "|" + t.getStart()).collect(Collectors.toSet());
        return Planner.plan(today, clock.now(), inputs(userId), examInputs(userId), slotInputs(userId), busy, Planner.Options.DEFAULT);
    }

    /**
     * Rebuilds the plan from today on. Missed planner tasks from earlier days are
     * counted against their subject (raising its priority) and replaced.
     */
    @Transactional
    public int replan(String userId) {
        LocalDate today = clock.today();
        ensureSubjectsForExams(userId);

        Map<String, Long> missed = tasks.findByUserIdAndAutoTrueAndDoneFalseAndDateBefore(userId, today).stream()
                .filter(t -> t.getSubject() != null)
                .collect(Collectors.groupingBy(t -> t.getSubject().toLowerCase(), Collectors.counting()));
        if (!missed.isEmpty()) {
            for (Subject s : subjects.findByUserIdOrderByName(userId)) {
                long n = missed.getOrDefault(s.getName().toLowerCase(), 0L);
                if (n > 0) s.setMissed(s.getMissed() + (int) n);
            }
            tasks.deleteAll(tasks.findByUserIdAndAutoTrueAndDoneFalseAndDateBefore(userId, today));
        }
        tasks.deleteByUserIdAndAutoTrueAndDoneFalseAndDateGreaterThanEqual(userId, today);
        tasks.flush();

        Planner.Result plan = preview(userId);
        Map<String, List<String>> docNames = docs.findByUserIdOrderByAddedAtDesc(userId).stream()
                .collect(Collectors.groupingBy(d -> d.getSubject().toLowerCase(), Collectors.mapping(d -> d.getName(), Collectors.toList())));
        Map<String, TaskWriter.Text> text = writer.write(plan.blocks(), docNames);

        for (Planner.Block b : plan.blocks()) {
            TaskWriter.Text t = text.getOrDefault(TaskWriter.key(b), TaskWriter.fallback(b));
            Task task = new Task();
            task.setUserId(userId);
            task.setTitle(t.title());
            task.setDetail(t.detail());
            task.setSubject(b.subject());
            task.setDate(b.date());
            task.setStart(b.start());
            task.setEnd(b.end());
            task.setMinutes(b.minutes());
            task.setKind(b.kind().name().toLowerCase());
            task.setUnit(b.unit() == 0 ? null : b.unit());
            task.setCompletesUnit(b.completesUnit());
            task.setAuto(true);
            tasks.save(task);
        }
        User u = users.findById(userId).orElseThrow();
        u.setLastPlannedOn(today);
        users.save(u);
        log.info("Planned {} blocks for user {} ({} warnings)", plan.blocks().size(), userId, plan.warnings().size());
        return plan.blocks().size();
    }

    /** Re-plans once per day, the first time the student opens the app. */
    @Transactional
    public void ensureFresh(String userId) {
        User u = users.findById(userId).orElse(null);
        if (u != null && u.isOnboarded() && !clock.today().equals(u.getLastPlannedOn())) replan(userId);
    }

    /** Ticking off a planner task that finishes a unit moves the syllabus forward. */
    @Transactional
    public void onTaskToggled(String userId, Task t, boolean done) {
        if (t.getSubject() == null) return;
        subjects.findByUserIdAndNameIgnoreCase(userId, t.getSubject()).ifPresent(s -> {
            if (t.isCompletesUnit()) s.setUnitsDone(Math.max(0, Math.min(s.getTotalUnits(), s.getUnitsDone() + (done ? 1 : -1))));
            if (done && s.getMissed() > 0) s.setMissed(s.getMissed() - 1);
            subjects.save(s);
        });
    }

    public void ensureSubjectsForExams(String userId) {
        for (Exam e : exams.findByUserIdOrderByDateAsc(userId)) {
            if (subjects.findByUserIdAndNameIgnoreCase(userId, e.getSubject()).isEmpty()) {
                Subject s = new Subject();
                s.setUserId(userId);
                s.setName(e.getSubject());
                subjects.save(s);
            }
        }
    }

    private List<Planner.SubjectIn> inputs(String userId) {
        return subjects.findByUserIdOrderByName(userId).stream().map(s -> {
            List<QuizResult> last = results.findTop3ByUserIdAndSubjectIgnoreCaseOrderByAtDesc(userId, s.getName());
            Double avg = last.isEmpty() ? null : last.stream().mapToDouble(r -> r.getScore() / (double) r.getTotal()).average().orElse(0);
            return new Planner.SubjectIn(s.getName(), s.getWeakness(), s.getTotalUnits(), s.getUnitsDone(), s.getTopics(), avg, s.getMissed());
        }).toList();
    }

    private List<Planner.ExamIn> examInputs(String userId) {
        return exams.findByUserIdOrderByDateAsc(userId).stream().map(e -> new Planner.ExamIn(e.getSubject(), e.getName(), e.getDate())).toList();
    }

    private List<Planner.SlotIn> slotInputs(String userId) {
        return slots.findByUserIdOrderByDayAscStartAsc(userId).stream()
                .map(s -> new Planner.SlotIn(DayOfWeek.of(s.getDay()), s.getStart(), s.getEnd())).toList();
    }

}
