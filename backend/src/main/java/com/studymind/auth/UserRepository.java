package com.studymind.auth;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface UserRepository extends JpaRepository<User, String> {
    Optional<User> findByEmailIgnoreCase(String email);

    Optional<User> findByGoogleSub(String googleSub);

    @Modifying
    @org.springframework.transaction.annotation.Transactional
    @Query("update User u set u.xp = u.xp + :n where u.id = :id")
    void addXp(String id, int n);
}
