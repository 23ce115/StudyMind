package com.studymind.stats;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ActivityRepository extends JpaRepository<Activity, String> {
    List<Activity> findTop6ByUserIdOrderByAtDesc(String userId);
}
