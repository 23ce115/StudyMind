package com.studymind.seed;

import com.studymind.auth.User;
import com.studymind.chat.Chat;
import com.studymind.chat.ChatRepository;
import com.studymind.chat.Message;
import com.studymind.chat.MessageRepository;
import com.studymind.chat.RagService;
import com.studymind.auth.UserRepository;
import com.studymind.config.AppProperties;
import com.studymind.config.Clock;
import com.studymind.config.Xp;
import com.studymind.docs.Document;
import com.studymind.docs.DocumentController;
import com.studymind.docs.DocumentRepository;
import com.studymind.docs.IngestionService;
import com.studymind.docs.PdfText;
import com.studymind.plan.Exam;
import com.studymind.plan.ExamRepository;
import com.studymind.plan.PlannerService;
import com.studymind.plan.Subject;
import com.studymind.plan.SubjectRepository;
import com.studymind.plan.TimeSlot;
import com.studymind.plan.TimeSlotRepository;
import com.studymind.stats.StudyDayRepository;
import com.studymind.study.Flashcard;
import com.studymind.study.FlashcardRepository;
import com.studymind.study.GenerationService;
import com.studymind.study.Quiz;
import com.studymind.study.QuizRepository;
import com.studymind.study.QuizResult;
import com.studymind.study.QuizResultRepository;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Creates a ready-to-demo account on first start:
 * demo@studymind.app / demo1234 with three sample PDFs, exams, a timetable,
 * weakness ratings, some history and a generated plan.
 */
@Component
public class DemoSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DemoSeeder.class);
    public static final String EMAIL = "demo@studymind.app";
    public static final String PASSWORD = "demo1234";

    private final AppProperties props;
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final SubjectRepository subjects;
    private final ExamRepository exams;
    private final TimeSlotRepository slots;
    private final DocumentController documents;
    private final DocumentRepository docRepo;
    private final IngestionService ingestion;
    private final GenerationService gen;
    private final FlashcardRepository cards;
    private final QuizRepository quizzes;
    private final QuizResultRepository results;
    private final StudyDayRepository days;
    private final PlannerService planner;
    private final Xp xp;
    private final Clock clock;
    private final ChatRepository chats;
    private final MessageRepository messages;
    private final RagService rag;

    public DemoSeeder(AppProperties props, UserRepository users, PasswordEncoder encoder, SubjectRepository subjects,
                      ExamRepository exams, TimeSlotRepository slots, DocumentController documents, DocumentRepository docRepo, IngestionService ingestion,
                      GenerationService gen, FlashcardRepository cards, QuizRepository quizzes, QuizResultRepository results,
                      StudyDayRepository days, PlannerService planner, Xp xp, Clock clock,
                      ChatRepository chats, MessageRepository messages, RagService rag) {
        this.props = props;
        this.users = users;
        this.encoder = encoder;
        this.subjects = subjects;
        this.exams = exams;
        this.slots = slots;
        this.documents = documents;
        this.docRepo = docRepo;
        this.ingestion = ingestion;
        this.gen = gen;
        this.cards = cards;
        this.quizzes = quizzes;
        this.results = results;
        this.days = days;
        this.planner = planner;
        this.xp = xp;
        this.clock = clock;
        this.chats = chats;
        this.messages = messages;
        this.rag = rag;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        if (!props.demo().seed() || users.findByEmailIgnoreCase(EMAIL).isPresent()) return;
        log.info("Creating demo account {} / {}", EMAIL, PASSWORD);
        LocalDate today = clock.today();

        User u = new User();
        u.setEmail(EMAIL);
        u.setPasswordHash(encoder.encode(PASSWORD));
        u.setEmailVerified(true);
        u.setName("Shrey");
        u.setFullName("Shrey Chauhan");
        u.setProgram("BTech CSE · SVIT");
        u.setXp(1020);
        users.save(u);
        String id = u.getId();

        subject(id, "DBMS", 4, 4, 1, List.of("Functional dependencies and keys", "1NF and 2NF", "3NF and BCNF", "B+ tree indexing"));
        subject(id, "OS", 3, 3, 0, List.of("Race conditions", "Semaphores and mutexes", "Deadlocks"));
        subject(id, "ML", 2, 5, 3, List.of("Regression", "Classification", "Overfitting", "SVM", "Clustering"));
        subject(id, "Cloud", 5, 3, 0, List.of("Cloud basics", "Service models", "Deployment models and virtualisation"));
        exam(id, "Cloud Computing", "Cloud", today.plusDays(11));
        exam(id, "Machine Learning", "ML", today.plusDays(14));
        exam(id, "Database Systems", "DBMS", today.plusDays(18));
        exam(id, "Operating Systems", "OS", today.plusDays(22));
        for (int d = 1; d <= 5; d++) slot(id, d, "18:00", "20:00");
        for (int d = 6; d <= 7; d++) {
            slot(id, d, "10:00", "12:00");
            slot(id, d, "16:00", "18:00");
        }

        Document dbms = pdf(id, "DBMS_Unit3_Notes", "DBMS");
        Document os = pdf(id, "Operating_Systems_Concurrency", "OS");
        pdf(id, "Cloud_Computing_Notes", "Cloud");

        try {
            for (var c : gen.flashcards(os, 8)) {
                Flashcard f = new Flashcard();
                f.setUserId(id);
                f.setDocId(os.getId());
                f.setFront(c.front());
                f.setBack(c.back());
                cards.save(f);
            }
            var draft = gen.quiz(dbms, 6);
            Quiz q = new Quiz();
            q.setUserId(id);
            q.setDocId(dbms.getId());
            q.setSubject("DBMS");
            q.setTitle(draft.title());
            q.setQuestions(draft.questions());
            quizzes.save(q);
            QuizResult r = new QuizResult();
            r.setUserId(id);
            r.setQuizId(q.getId());
            r.setSubject("DBMS");
            r.setScore(Math.max(1, draft.questions().size() / 2));
            r.setTotal(draft.questions().size());
            results.save(r);
        } catch (Exception e) {
            log.warn("Skipped demo cards/quiz: {}", e.getMessage());
        }

        try {
            Chat c = new Chat();
            c.setUserId(id);
            c.setDocId(dbms.getId());
            c.setTitle("DBMS normalization forms");
            chats.save(c);
            Message q = new Message();
            q.setChatId(c.getId());
            q.setRole("user");
            q.setText("What's the main difference between 3NF and BCNF? Use an example from my notes.");
            messages.save(q);
            Message a = rag.answer(id, c, q.getText(), List.of());
            a.setChatId(c.getId());
            a.setCreatedAt(java.time.Instant.now().plusMillis(5));
            messages.save(a);
        } catch (Exception e) {
            log.warn("Skipped demo chat: {}", e.getMessage());
        }

        int[] minutes = {40, 25, 0, 55, 30, 45, 20, 0, 35, 60, 50, 25, 40, 0};
        for (int i = 0; i < minutes.length; i++) {
            if (minutes[i] > 0) days.add(id, today.minusDays(13 - i), minutes[i], 0);
        }
        xp.log(id, "doc", "Cloud_Computing_Notes.pdf", "Uploaded a document");
        xp.log(id, "quiz", "DBMS quiz", "Scored 3 / 6");

        u = users.findById(id).orElseThrow();
        u.setOnboarded(true);
        users.save(u);
        planner.replan(id);
        log.info("Demo account ready");
    }

    private void subject(String userId, String name, int weakness, int units, int done, List<String> topics) {
        Subject s = new Subject();
        s.setUserId(userId);
        s.setName(name);
        s.setWeakness(weakness);
        s.setTotalUnits(units);
        s.setUnitsDone(done);
        s.setTopics(topics);
        subjects.save(s);
    }

    private void exam(String userId, String name, String subject, LocalDate date) {
        Exam e = new Exam();
        e.setUserId(userId);
        e.setName(name);
        e.setSubject(subject);
        e.setDate(date);
        exams.save(e);
    }

    private void slot(String userId, int day, String start, String end) {
        TimeSlot t = new TimeSlot();
        t.setUserId(userId);
        t.setDay(day);
        t.setStart(LocalTime.parse(start));
        t.setEnd(LocalTime.parse(end));
        slots.save(t);
    }

    /** Turns a bundled text file into a real PDF and runs it through the normal upload pipeline. */
    private Document pdf(String userId, String name, String subject) throws Exception {
        String text = new ClassPathResource("seed/" + name + ".txt").getContentAsString(StandardCharsets.UTF_8);
        List<String> pages = Arrays.stream(text.split("\n===\n")).map(String::trim).toList();
        byte[] bytes = PdfText.write(name.replace('_', ' '), pages);
        Document d = documents.store(userId, name + ".pdf", subject, bytes);
        ingestion.ingest(d.getId());
        return docRepo.findById(d.getId()).orElseThrow();
    }
}
