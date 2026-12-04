package com.studymind.docs;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/**
 * Chunk storage and retrieval with plain SQL: pgvector cosine distance for
 * semantic search, Postgres full-text search as a keyword backup, merged with
 * reciprocal rank fusion (hybrid search).
 */
@Repository
public class ChunkStore {
    private final JdbcTemplate jdbc;

    public ChunkStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static final RowMapper<Chunk> ROW = (rs, i) -> new Chunk(rs.getLong("id"), rs.getString("document_id"),
            rs.getString("name"), rs.getInt("page"), rs.getString("content"), rs.getDouble("score"));

    public long insert(String documentId, String userId, int page, int idx, String content) {
        return jdbc.queryForObject("INSERT INTO chunks(document_id, user_id, page, idx, content) VALUES (?,?,?,?,?) RETURNING id",
                Long.class, documentId, userId, page, idx, content);
    }

    public void setEmbedding(long chunkId, float[] v) {
        jdbc.update("UPDATE chunks SET embedding = ?::vector WHERE id = ?", toVector(v), chunkId);
    }

    public List<Chunk> forDocument(String documentId) {
        return jdbc.query("""
                SELECT c.id, c.document_id, d.name, c.page, c.content, 0 AS score
                FROM chunks c JOIN documents d ON d.id = c.document_id
                WHERE c.document_id = ? ORDER BY c.page, c.idx""", ROW, documentId);
    }

    /** Evenly spaced chunks covering the whole document, for summaries, quizzes, cards and mind maps. */
    public List<Chunk> spread(String documentId, int maxChunks) {
        List<Chunk> all = forDocument(documentId);
        if (all.size() <= maxChunks) return all;
        List<Chunk> out = new ArrayList<>();
        for (int i = 0; i < maxChunks; i++) out.add(all.get((int) ((long) i * all.size() / maxChunks)));
        return out;
    }

    public List<Chunk> vectorSearch(String userId, String docId, float[] query, int k) {
        String sql = """
                SELECT c.id, c.document_id, d.name, c.page, c.content, 1 - (c.embedding <=> ?::vector) AS score
                FROM chunks c JOIN documents d ON d.id = c.document_id
                WHERE c.user_id = ? AND c.embedding IS NOT NULL AND vector_dims(c.embedding) = ?
                """ + (docId != null ? " AND c.document_id = ?" : "") + " ORDER BY c.embedding <=> ?::vector LIMIT ?";
        String v = toVector(query);
        return docId != null
                ? jdbc.query(sql, ROW, v, userId, query.length, docId, v, k)
                : jdbc.query(sql, ROW, v, userId, query.length, v, k);
    }

    public List<Chunk> keywordSearch(String userId, String docId, String text, int k) {
        String q = Arrays.stream(text.toLowerCase().split("[^a-z0-9+]+"))
                .map(w -> w.replace("+", ""))
                .filter(w -> w.length() > 2)
                .distinct().limit(20)
                .collect(Collectors.joining(" | "));
        if (q.isBlank()) return List.of();
        String sql = """
                SELECT c.id, c.document_id, d.name, c.page, c.content, ts_rank_cd(c.tsv, query) AS score
                FROM chunks c JOIN documents d ON d.id = c.document_id, to_tsquery('english', ?) query
                WHERE c.user_id = ? AND c.tsv @@ query""" + (docId != null ? " AND c.document_id = ?" : "")
                + " ORDER BY score DESC LIMIT ?";
        return docId != null ? jdbc.query(sql, ROW, q, userId, docId, k) : jdbc.query(sql, ROW, q, userId, k);
    }

    /** Reciprocal rank fusion of several ranked lists. */
    public static List<Chunk> fuse(int k, List<List<Chunk>> lists) {
        Map<Long, Double> score = new LinkedHashMap<>();
        Map<Long, Chunk> byId = new LinkedHashMap<>();
        for (List<Chunk> list : lists) {
            for (int rank = 0; rank < list.size(); rank++) {
                Chunk c = list.get(rank);
                byId.putIfAbsent(c.id(), c);
                score.merge(c.id(), 1.0 / (60 + rank), Double::sum);
            }
        }
        return score.entrySet().stream()
                .sorted(Map.Entry.<Long, Double>comparingByValue().reversed())
                .limit(k)
                .map(e -> byId.get(e.getKey()))
                .toList();
    }

    private static String toVector(float[] v) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < v.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(v[i]);
        }
        return sb.append(']').toString();
    }
}
