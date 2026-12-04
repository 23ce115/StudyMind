package com.studymind.auth;

import com.studymind.config.ApiException;
import com.studymind.config.Me;
import org.springframework.stereotype.Component;

@Component
public class Users {
    private final UserRepository repo;

    public Users(UserRepository repo) {
        this.repo = repo;
    }

    public User current() {
        return repo.findById(Me.id()).orElseThrow(() -> new ApiException(org.springframework.http.HttpStatus.UNAUTHORIZED, "Please sign in again."));
    }

    public User save(User u) {
        return repo.save(u);
    }
}
