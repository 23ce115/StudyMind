package com.studymind.plan;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/**
 * The study planner. Pure Java with no AI and no database, so the same inputs
 * always give the same plan (and it is easy to unit test).
 *
 * <ol>
 *   <li>Score every subject 0-100 from weakness (35%), exam closeness (30%),
 *       syllabus left (20%), recent quiz scores (10%) and missed tasks (5%).</li>
 *   <li>Estimate the minutes each subject needs: units left x (30 + 15 x weakness).</li>
 *   <li>Cut the weekly free slots into study blocks of at most 55 minutes with
 *       10-minute breaks, for every day up to the last exam.</li>
 *   <li>Walk the days in order. The day before an exam is a buffer day for it
 *       (practice quiz + full revision). Otherwise each block starts with any
 *       spaced revision that is due (1, 3 and 7 days after a unit is learned),
 *       then goes to the subject with the highest score plus deadline pressure
 *       (minutes still needed / free minutes left before its exam).</li>
 * </ol>
 */
public final class Planner {
    private Planner() {}

    public enum Kind { LEARN, REVISE, PRACTICE, BUFFER }

    public record SubjectIn(String name, int weakness, int totalUnits, int unitsDone, List<String> topics, Double quizAvg, int missed) {}

    public record ExamIn(String subject, String name, LocalDate date) {}

    public record SlotIn(DayOfWeek day, LocalTime start, LocalTime end) {}

    public record Block(LocalDate date, LocalTime start, LocalTime end, String subject, Kind kind, int unit, String topic,
                        boolean completesUnit, String exam) {
        public int minutes() {
            return (int) ChronoUnit.MINUTES.between(start, end);
        }
    }

    public record Priority(String subject, int score, Map<String, Integer> factors, int weakness, Integer daysLeft,
                           int unitsLeft, Integer quizAvg, int missed, int needMinutes, int plannedMinutes) {}

    public record Result(List<Block> blocks, List<Priority> priorities, List<String> warnings) {}

    public record Options(int maxBlock, int minBlock, int breakMinutes, int horizonDays) {
        public static final Options DEFAULT = new Options(55, 25, 10, 60);
    }

    static final double W_WEAK = 0.35, W_URGENT = 0.30, W_SYLLABUS = 0.20, W_QUIZ = 0.10, W_MISSED = 0.05;
    static final int[] REVISION_DAYS = {1, 3, 7};

    /** Minutes one syllabus unit takes: 45 (strong) to 105 (very weak). */
    public static int minutesPerUnit(int weakness) {
        return 30 + 15 * clamp(weakness, 1, 5);
    }

    private static final class State {
        final SubjectIn in;
        final ExamIn exam;
        final int perUnit;
        final int demand;
        int remaining;
        int progress;
        int unit;      // 0-based index of the unit being learned
        int planned;

        State(SubjectIn in, ExamIn exam) {
            this.in = in;
            this.exam = exam;
            this.perUnit = minutesPerUnit(in.weakness());
            this.unit = Math.max(0, in.unitsDone());
            this.demand = Math.max(0, in.totalUnits() - unit) * perUnit;
            this.remaining = demand;
        }

        String topic(int idx) {
            List<String> t = in.topics();
            return t != null && idx < t.size() && !t.get(idx).isBlank() ? t.get(idx).trim() : "Unit " + (idx + 1);
        }
    }

    private record Rev(LocalDate due, State s, int unit) {}

    public static Result plan(LocalDate today, LocalTime now, List<SubjectIn> subjects, List<ExamIn> exams,
                              List<SlotIn> slots, Set<String> busy, Options o) {
        Map<String, ExamIn> nextExam = new HashMap<>();
        exams.stream().filter(e -> e.date().isAfter(today)).sorted(Comparator.comparing(ExamIn::date))
                .forEach(e -> nextExam.putIfAbsent(key(e.subject()), e));

        List<State> states = subjects.stream().map(s -> new State(s, nextExam.get(key(s.name())))).toList();
        List<String> warnings = new ArrayList<>();
        if (nextExam.isEmpty()) warnings.add("Add your upcoming exams so the plan knows your deadlines.");
        if (slots.isEmpty()) warnings.add("Add your free time in the weekly timetable so there is time to plan into.");

        LocalDate end = states.stream().filter(s -> s.exam != null).map(s -> s.exam.date()).max(LocalDate::compareTo)
                .orElse(today.plusDays(13));
        if (end.isAfter(today.plusDays(o.horizonDays()))) end = today.plusDays(o.horizonDays());

        // Free study blocks per day.
        TreeMap<LocalDate, List<LocalTime[]>> free = new TreeMap<>();
        for (LocalDate d = today; !d.isAfter(end); d = d.plusDays(1)) {
            List<LocalTime[]> day = new ArrayList<>();
            for (SlotIn s : slots.stream().sorted(Comparator.comparing(SlotIn::start)).toList()) {
                if (s.day() != d.getDayOfWeek()) continue;
                for (LocalTime[] b : split(s.start(), s.end(), o)) {
                    if (d.equals(today) && b[0].isBefore(now)) continue;
                    if (busy.contains(d + "|" + b[0])) continue;
                    day.add(b);
                }
            }
            free.put(d, day);
        }

        List<Block> out = new ArrayList<>();
        List<Rev> revisions = new ArrayList<>();
        for (var entry : free.entrySet()) {
            LocalDate d = entry.getKey();
            List<State> examTomorrow = states.stream().filter(s -> s.exam != null && s.exam.date().equals(d.plusDays(1))).toList();
            Map<State, Integer> bufferCount = new HashMap<>();
            State last = null;
            int i = 0;
            for (LocalTime[] b : entry.getValue()) {
                LocalTime cursor = b[0];
                int left = minutes(b[0], b[1]);

                if (!examTomorrow.isEmpty()) {           // buffer day before an exam
                    State s = examTomorrow.get(i++ % examTomorrow.size());
                    int n = bufferCount.merge(s, 1, Integer::sum);
                    out.add(new Block(d, b[0], b[1], s.in.name(), n == 1 ? Kind.PRACTICE : Kind.BUFFER, 0,
                            n == 1 ? "Practice test" : "Full revision", false, s.exam.name()));
                    s.planned += left;
                    continue;
                }

                Rev due = revisions.stream().filter(r -> !r.due().isAfter(d) && examAfter(r.s(), d))
                        .min(Comparator.comparing(Rev::due)).orElse(null);
                if (due != null) {
                    revisions.remove(due);
                    int len = left >= 45 ? 20 : left;
                    LocalTime to = cursor.plusMinutes(len);
                    out.add(new Block(d, cursor, to, due.s().in.name(), Kind.REVISE, due.unit() + 1, due.s().topic(due.unit()),
                            false, examName(due.s())));
                    due.s().planned += len;
                    cursor = to;
                    left -= len;
                    last = due.s();
                }
                if (left < 20) continue;

                State pick = null;
                double best = -1;
                for (State s : states) {
                    if (s.remaining <= 0 || (s.exam != null && !s.exam.date().isAfter(d.plusDays(1)))) continue;
                    double v = dynamicScore(s, d, free, o) * (s == last ? 0.8 : 1.0);
                    if (v > best) {
                        best = v;
                        pick = s;
                    }
                }
                if (pick != null) {
                    int startUnit = pick.unit;
                    boolean completes = false;
                    pick.remaining -= left;
                    pick.progress += left;
                    pick.planned += left;
                    while (pick.progress >= pick.perUnit && pick.unit < pick.in.totalUnits()) {
                        pick.progress -= pick.perUnit;
                        completes = true;
                        for (int off : REVISION_DAYS) {
                            LocalDate r = d.plusDays(off);
                            if (pick.exam == null || r.isBefore(pick.exam.date().minusDays(1))) revisions.add(new Rev(r, pick, pick.unit));
                        }
                        pick.unit++;
                    }
                    out.add(new Block(d, cursor, b[1], pick.in.name(), Kind.LEARN, startUnit + 1, pick.topic(startUnit), completes, examName(pick)));
                    last = pick;
                    continue;
                }
                // Nothing new to learn: practise for any exam in the next week, otherwise leave the time free.
                State practice = states.stream()
                        .filter(s -> s.exam != null && s.exam.date().isAfter(d.plusDays(1)) && s.exam.date().isBefore(d.plusDays(8)))
                        .max(Comparator.comparingDouble(s -> staticScore(s.in, daysBetween(d, s.exam)))).orElse(null);
                if (practice != null) {
                    out.add(new Block(d, cursor, b[1], practice.in.name(), Kind.PRACTICE, 0, "Mixed practice", false, practice.exam.name()));
                    practice.planned += left;
                    last = practice;
                }
            }
        }

        List<Priority> priorities = new ArrayList<>();
        for (State s : states) {
            Integer days = s.exam == null ? null : daysBetween(today, s.exam);
            priorities.add(new Priority(s.in.name(), (int) Math.round(staticScore(s.in, days) * 100), factors(s.in, days),
                    s.in.weakness(), days, Math.max(0, s.in.totalUnits() - s.in.unitsDone()),
                    s.in.quizAvg() == null ? null : (int) Math.round(s.in.quizAvg() * 100), s.in.missed(), s.demand, s.planned));
            if (s.remaining > 0 && s.exam != null && !slots.isEmpty()) {
                warnings.add(String.format(Locale.ROOT, "Not enough free time before %s: about %.1f h of %s is still unplanned. Add free slots or mark units done.",
                        s.exam.name(), s.remaining / 60.0, s.in.name()));
            }
        }
        priorities.sort(Comparator.comparingInt(Priority::score).reversed());
        return new Result(out, priorities, warnings);
    }

    /** 0..1 priority of a subject when its exam is daysLeft away (null = no exam). */
    static double staticScore(SubjectIn s, Integer daysLeft) {
        return factors(s, daysLeft).values().stream().mapToInt(Integer::intValue).sum() / 100.0;
    }

    /** Each factor's contribution in points (they add up to the 0-100 score). */
    static Map<String, Integer> factors(SubjectIn s, Integer daysLeft) {
        double weak = (clamp(s.weakness(), 1, 5) - 1) / 4.0;
        double urgent = daysLeft == null ? 0.1 : 7.0 / (Math.max(0, daysLeft) + 7.0);
        double syllabus = s.totalUnits() <= 0 ? 0 : Math.max(0, s.totalUnits() - s.unitsDone()) / (double) s.totalUnits();
        double quiz = s.quizAvg() == null ? 0 : Math.max(0, Math.min(1, (0.8 - s.quizAvg()) / 0.8));
        double missed = Math.min(5, Math.max(0, s.missed())) / 5.0;
        Map<String, Integer> f = new LinkedHashMap<>();
        f.put("weakness", (int) Math.round(W_WEAK * weak * 100));
        f.put("examSoon", (int) Math.round(W_URGENT * urgent * 100));
        f.put("syllabusLeft", (int) Math.round(W_SYLLABUS * syllabus * 100));
        f.put("quizScores", (int) Math.round(W_QUIZ * quiz * 100));
        f.put("missedTasks", (int) Math.round(W_MISSED * missed * 100));
        return f;
    }

    private static double dynamicScore(State s, LocalDate d, TreeMap<LocalDate, List<LocalTime[]>> free, Options o) {
        Integer days = s.exam == null ? null : daysBetween(d, s.exam);
        double base = staticScore(s.in, days) * (0.6 + 0.4 * s.remaining / Math.max(1.0, s.demand));
        if (s.exam == null) return base;
        int capacity = free.subMap(d, true, s.exam.date().minusDays(1), false).values().stream()
                .flatMap(List::stream).mapToInt(b -> minutes(b[0], b[1])).sum();
        double pressure = s.remaining / Math.max(1.0, capacity);
        return base + pressure;
    }

    /** Cuts a free slot into blocks of at most maxBlock minutes with breaks in between. */
    static List<LocalTime[]> split(LocalTime start, LocalTime end, Options o) {
        int dur = minutes(start, end);
        List<LocalTime[]> out = new ArrayList<>();
        if (dur < 15) return out;
        int n = (int) Math.ceil((dur + o.breakMinutes()) / (double) (o.maxBlock() + o.breakMinutes()));
        int len = (dur - (n - 1) * o.breakMinutes()) / n;
        if (len < Math.min(o.minBlock(), dur)) {
            n = 1;
            len = dur;
        }
        LocalTime t = start;
        for (int i = 0; i < n; i++) {
            out.add(new LocalTime[]{t, t.plusMinutes(len)});
            t = t.plusMinutes(len + o.breakMinutes());
        }
        return out;
    }

    private static boolean examAfter(State s, LocalDate d) {
        return s.exam == null || s.exam.date().isAfter(d.plusDays(1));
    }

    private static String examName(State s) {
        return s.exam == null ? null : s.exam.name();
    }

    private static int daysBetween(LocalDate a, ExamIn e) {
        return (int) ChronoUnit.DAYS.between(a, e.date());
    }

    private static int minutes(LocalTime a, LocalTime b) {
        return (int) ChronoUnit.MINUTES.between(a, b);
    }

    private static int clamp(int v, int lo, int hi) {
        return Math.max(lo, Math.min(hi, v));
    }

    private static String key(String subject) {
        return subject == null ? "" : subject.trim().toLowerCase(Locale.ROOT);
    }
}
