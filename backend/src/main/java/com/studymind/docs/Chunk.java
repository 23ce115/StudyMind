package com.studymind.docs;

/** A piece of a document's text, with the page it came from. */
public record Chunk(long id, String documentId, String docName, int page, String content, double score) {
    public String cite() {
        return docName + ", p." + page;
    }
}
