package com.studymind.plan;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class PlannerTest {
    static final LocalDate MONDAY = LocalDate.of(2026, 12, 7);
    static final LocalTime MORNING = LocalTime.of(6, 0);

    static List<Planner.SlotIn> evenings() {
        return List.of(DayOfWeek.values()).stream()
                .map(d -> new Planner.SlotIn(d, LocalTime.of(18, 0), LocalTime.of(20, 0))).toList();
    }

    static Planner.SubjectIn subject(String name, int weakness, int units) {
        return new Planner.SubjectIn(name, weakness, units, 0, List.of(), null, 0);
    }

    @Test
    void weakerSubjectWithSameExamDateScoresHigher() {
        var exams = List.of(new Planner.ExamIn("DBMS", "DBMS", MONDAY.plusDays(14)), new Planner.ExamIn("OS", "OS", MONDAY.plusDays(14)));
        var r = Planner.plan(MONDAY, MORNING, List.of(subject("DBMS", 5, 4), subject("OS", 1, 4)), exams, evenings(), Set.of(), Planner.Options.DEFAULT);
        assertThat(r.priorities().getFirst().subject()).isEqualTo("DBMS");
        int dbms = r.blocks().stream().filter(b -> b.subject().equals("DBMS")).mapToInt(Planner.Block::minutes).sum();
        int os = r.blocks().stream().filter(b -> b.subject().equals("OS")).mapToInt(Planner.Block::minutes).sum();
        assertThat(dbms).isGreaterThan(os);
    }

    @Test
    void dayBeforeExamIsBufferAndNothingIsPlannedAfterTheExam() {
        LocalDate exam = MONDAY.plusDays(6);
        var r = Planner.plan(MONDAY, MORNING, List.of(subject("ML", 3, 3)), List.of(new Planner.ExamIn("ML", "ML exam", exam)),
                evenings(), Set.of(), Planner.Options.DEFAULT);
        var dayBefore = r.blocks().stream().filter(b -> b.date().equals(exam.minusDays(1))).toList();
        assertThat(dayBefore).isNotEmpty().allMatch(b -> b.kind() == Planner.Kind.PRACTICE || b.kind() == Planner.Kind.BUFFER);
        assertThat(r.blocks()).allMatch(b -> b.date().isBefore(exam));
    }

    @Test
    void learnedUnitsGetSpacedRevision() {
        var r = Planner.plan(MONDAY, MORNING, List.of(subject("OS", 3, 2)), List.of(new Planner.ExamIn("OS", "OS", MONDAY.plusDays(20))),
                evenings(), Set.of(), Planner.Options.DEFAULT);
        var learned = r.blocks().stream().filter(Planner.Block::completesUnit).findFirst().orElseThrow();
        assertThat(r.blocks()).anyMatch(b -> b.kind() == Planner.Kind.REVISE && b.unit() == learned.unit()
                && b.date().equals(learned.date().plusDays(1)));
    }

    @Test
    void warnsWhenThereIsNotEnoughTime() {
        var r = Planner.plan(MONDAY, MORNING, List.of(subject("Cloud", 5, 20)), List.of(new Planner.ExamIn("Cloud", "Cloud", MONDAY.plusDays(3))),
                evenings(), Set.of(), Planner.Options.DEFAULT);
        assertThat(r.warnings()).anyMatch(w -> w.startsWith("Not enough free time"));
    }

    @Test
    void lowQuizScoresAndMissedTasksRaisePriority() {
        var base = new Planner.SubjectIn("AI", 3, 5, 0, List.of(), null, 0);
        var struggling = new Planner.SubjectIn("AI", 3, 5, 0, List.of(), 0.3, 4);
        assertThat(Planner.staticScore(struggling, 10)).isGreaterThan(Planner.staticScore(base, 10));
    }

    @Test
    void slotsAreSplitIntoBlocksWithBreaks() {
        var blocks = Planner.split(LocalTime.of(18, 0), LocalTime.of(20, 0), Planner.Options.DEFAULT);
        assertThat(blocks).hasSize(2);
        assertThat(blocks.get(0)[1]).isEqualTo(LocalTime.of(18, 55));
        assertThat(blocks.get(1)[0]).isEqualTo(LocalTime.of(19, 5));
    }

    @Test
    void skipsBusySlotsAndPastTimesToday() {
        var busy = Set.of(MONDAY.plusDays(1) + "|18:00");
        var r = Planner.plan(MONDAY, LocalTime.of(19, 30), List.of(subject("DBMS", 3, 3)),
                List.of(new Planner.ExamIn("DBMS", "DBMS", MONDAY.plusDays(10))), evenings(), busy, Planner.Options.DEFAULT);
        assertThat(r.blocks()).noneMatch(b -> b.date().equals(MONDAY));
        assertThat(r.blocks()).noneMatch(b -> b.date().equals(MONDAY.plusDays(1)) && b.start().equals(LocalTime.of(18, 0)));
    }
}
