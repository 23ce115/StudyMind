package com.studymind.limits;

import com.studymind.config.Me;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class UsageController {
    private final UsageService usage;

    public UsageController(UsageService usage) {
        this.usage = usage;
    }

    /** Today's AI actions and uploads, with the limits. */
    @GetMapping("/api/usage")
    public Map<String, Object> usage() {
        return usage.today(Me.id());
    }
}
