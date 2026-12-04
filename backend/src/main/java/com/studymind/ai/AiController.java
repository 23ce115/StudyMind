package com.studymind.ai;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AiController {
    private final AiService ai;

    public AiController(AiService ai) {
        this.ai = ai;
    }

    /** Which model is in use, so Settings can show it during the demo. */
    @GetMapping("/api/ai/status")
    public AiService.Status status() {
        return ai.status();
    }
}
