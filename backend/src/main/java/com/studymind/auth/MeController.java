package com.studymind.auth;

import com.studymind.docs.DocumentRepository;
import com.studymind.storage.FileStorage;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.transaction.annotation.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class MeController {
    private static final Logger log = LoggerFactory.getLogger(MeController.class);
    private final Users users;
    private final UserRepository repo;
    private final DocumentRepository docs;
    private final FileStorage storage;

    public MeController(Users users, UserRepository repo, DocumentRepository docs, FileStorage storage) {
        this.users = users;
        this.repo = repo;
        this.docs = docs;
        this.storage = storage;
    }

    /** Deletes the account, all its data (the database cascades) and its uploaded files. */
    @DeleteMapping("/me")
    @Transactional
    public ResponseEntity<Void> deleteMe() {
        User u = users.current();
        if (u.getEmail().equalsIgnoreCase(com.studymind.seed.DemoSeeder.EMAIL)) {
            throw com.studymind.config.ApiException.bad("The shared demo account can't be deleted.");
        }
        for (var d : docs.findByUserIdOrderByAddedAtDesc(u.getId())) {
            try {
                if (d.getFilePath() != null) storage.delete(d.getFilePath());
            } catch (Exception e) {
                log.warn("Could not delete file {}: {}", d.getFilePath(), e.getMessage());
            }
        }
        repo.delete(u);
        return ResponseEntity.noContent().build();
    }

    static Map<String, Object> profile(User u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId());
        m.put("email", u.getEmail());
        m.put("name", u.getName());
        m.put("full", u.getFullName());
        m.put("program", u.getProgram() == null ? "" : u.getProgram());
        m.put("onboarded", u.isOnboarded());
        m.put("emailVerified", u.isEmailVerified());
        m.put("google", u.getGoogleSub() != null);
        m.put("hasPassword", u.getPasswordHash() != null);
        if (u.getAvatarUrl() != null) m.put("avatar", u.getAvatarUrl());
        m.put("plan", u.getPlan());
        return m;
    }

    public record ProfilePatch(String name, String full, String program) {}

    public record SettingsPatch(Integer goalMinutes, Integer dailyQuestions) {}

    @GetMapping("/me")
    public Map<String, Object> me() {
        return profile(users.current());
    }

    @PatchMapping("/me")
    @Transactional
    public Map<String, Object> updateMe(@RequestBody ProfilePatch p) {
        User u = users.current();
        if (p.name() != null && !p.name().isBlank()) u.setName(p.name().trim());
        if (p.full() != null && !p.full().isBlank()) u.setFullName(p.full().trim());
        if (p.program() != null) u.setProgram(p.program().trim());
        return profile(users.save(u));
    }

    @GetMapping("/settings")
    public Map<String, Object> settings() {
        User u = users.current();
        return Map.of("goalMinutes", u.getGoalMinutes(), "dailyQuestions", u.getDailyQuestions());
    }

    @PatchMapping("/settings")
    @Transactional
    public Map<String, Object> updateSettings(@RequestBody SettingsPatch p) {
        User u = users.current();
        if (p.goalMinutes() != null) u.setGoalMinutes(Math.max(5, p.goalMinutes()));
        if (p.dailyQuestions() != null) u.setDailyQuestions(Math.max(1, p.dailyQuestions()));
        users.save(u);
        return Map.of("goalMinutes", u.getGoalMinutes(), "dailyQuestions", u.getDailyQuestions());
    }
}
