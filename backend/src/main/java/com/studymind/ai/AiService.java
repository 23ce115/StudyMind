package com.studymind.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.studymind.config.AppProperties;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * The only class that talks to the AI provider (through Spring AI).
 *
 * If no API key is configured, or the provider fails, callers get an empty
 * Optional and fall back to their offline logic, so the demo never breaks.
 */
@Service
public class AiService {
    private static final Logger log = LoggerFactory.getLogger(AiService.class);

    private final ObjectProvider<ChatModel> chatModel;
    private final ObjectProvider<EmbeddingModel> embeddingModel;
    private final ObjectMapper json;
    private final boolean enabled;
    private final boolean embeddingsEnabled;
    private final String model;
    private volatile String lastError;

    public AiService(ObjectProvider<ChatModel> chatModel, ObjectProvider<EmbeddingModel> embeddingModel, ObjectMapper json,
                     AppProperties props, @Value("${spring.ai.openai.api-key:none}") String apiKey,
                     @Value("${spring.ai.openai.chat.options.model:}") String model) {
        this.chatModel = chatModel;
        this.embeddingModel = embeddingModel;
        this.json = json;
        this.enabled = apiKey != null && !apiKey.isBlank() && !apiKey.equals("none");
        this.embeddingsEnabled = enabled && props.ai().embeddingsEnabled();
        this.model = model;
        log.info(enabled ? "AI provider enabled, chat model {}" : "No AI_API_KEY set: running with offline fallbacks", model);
    }

    public boolean enabled() {
        return enabled;
    }

    public Status status() {
        return new Status(enabled, embeddingsEnabled, enabled ? model : "offline", lastError);
    }

    public record Status(boolean enabled, boolean embeddings, String model, String lastError) {}

    /** Plain text completion. */
    public Optional<String> complete(String system, String user) {
        if (!enabled) return Optional.empty();
        try {
            var res = chatModel.getObject().call(new Prompt(List.of(new SystemMessage(system), new UserMessage(user))));
            String text = res.getResult().getOutput().getText();
            lastError = null;
            return Optional.ofNullable(text).filter(t -> !t.isBlank());
        } catch (Exception e) {
            lastError = e.getMessage();
            log.warn("AI call failed: {}", e.getMessage());
            return Optional.empty();
        }
    }

    /** Completion that must be JSON. Strips ``` fences and retries once on bad JSON. */
    public Optional<JsonNode> completeJson(String system, String user) {
        String sys = system + "\n\nReply with valid JSON only. No markdown fences, no commentary.";
        for (int attempt = 0; attempt < 2; attempt++) {
            Optional<String> out = complete(sys, user);
            if (out.isEmpty()) return Optional.empty();
            try {
                return Optional.of(json.readTree(stripFences(out.get())));
            } catch (Exception e) {
                log.warn("AI returned invalid JSON (attempt {}): {}", attempt + 1, e.getMessage());
            }
        }
        return Optional.empty();
    }

    /** Embeds texts in batches. Empty if embeddings are off or the provider fails. */
    public Optional<List<float[]>> embed(List<String> texts) {
        if (!embeddingsEnabled || texts.isEmpty()) return Optional.empty();
        try {
            List<float[]> out = new ArrayList<>();
            for (int i = 0; i < texts.size(); i += 50) {
                out.addAll(embeddingModel.getObject().embed(texts.subList(i, Math.min(texts.size(), i + 50))));
            }
            return Optional.of(out);
        } catch (Exception e) {
            lastError = e.getMessage();
            log.warn("Embedding failed, using full-text search instead: {}", e.getMessage());
            return Optional.empty();
        }
    }

    static String stripFences(String s) {
        String t = s.trim();
        if (t.startsWith("```")) {
            t = t.replaceFirst("^```[a-zA-Z]*\\s*", "");
            int end = t.lastIndexOf("```");
            if (end >= 0) t = t.substring(0, end);
        }
        int obj = indexOfAny(t, '{', '[');
        if (obj > 0) t = t.substring(obj);
        return t.trim();
    }

    private static int indexOfAny(String s, char a, char b) {
        int i = s.indexOf(a), j = s.indexOf(b);
        if (i < 0) return j;
        if (j < 0) return i;
        return Math.min(i, j);
    }
}
