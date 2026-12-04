package com.studymind.study;

import com.studymind.config.ApiException;
import com.studymind.config.Me;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/mindmaps")
public class MindMapController {
    private final MindMapRepository maps;

    public MindMapController(MindMapRepository maps) {
        this.maps = maps;
    }

    @GetMapping
    public List<MindMap> list() {
        return maps.findByUserIdOrderByCreatedAtDesc(Me.id());
    }

    @GetMapping("/{id}")
    public MindMap get(@PathVariable String id) {
        return find(id);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        maps.delete(find(id));
        return ResponseEntity.noContent().build();
    }

    private MindMap find(String id) {
        return maps.findByIdAndUserId(id, Me.id()).orElseThrow(() -> ApiException.notFound("Mind map"));
    }
}
