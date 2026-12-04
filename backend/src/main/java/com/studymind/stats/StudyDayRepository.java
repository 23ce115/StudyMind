package com.studymind.stats;

import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface StudyDayRepository extends JpaRepository<StudyDay, StudyDay.Key> {
    List<StudyDay> findByUserId(String userId);

    @Modifying
    @org.springframework.transaction.annotation.Transactional
    @Query(value = """
            INSERT INTO study_days(user_id, day, minutes, questions) VALUES (:userId, :day, :minutes, :questions)
            ON CONFLICT (user_id, day) DO UPDATE SET minutes = study_days.minutes + :minutes,
                                                     questions = study_days.questions + :questions
            """, nativeQuery = true)
    void add(String userId, LocalDate day, int minutes, int questions);
}
