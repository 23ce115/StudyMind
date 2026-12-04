package com.studymind.docs;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.text.PDFTextStripper;

/** PDF helpers built on Apache PDFBox. */
public final class PdfText {
    private PdfText() {}

    /** Text of each page (index 0 = page 1). */
    public static List<String> pages(byte[] pdf) throws IOException {
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            PDFTextStripper strip = new PDFTextStripper();
            List<String> out = new ArrayList<>();
            for (int p = 1; p <= doc.getNumberOfPages(); p++) {
                strip.setStartPage(p);
                strip.setEndPage(p);
                out.add(clean(strip.getText(doc)));
            }
            return stripRunningHeader(out);
        }
    }

    /** Removes a header line (like the document title) that repeats at the top of most pages. */
    static List<String> stripRunningHeader(List<String> pages) {
        if (pages.size() < 2) return pages.stream().map(PdfText::reflow).toList();
        java.util.Map<String, Long> firsts = pages.stream().map(p -> p.lines().findFirst().orElse("").trim())
                .filter(l -> !l.isEmpty()).collect(java.util.stream.Collectors.groupingBy(l -> l, java.util.stream.Collectors.counting()));
        String header = firsts.entrySet().stream().filter(e -> e.getValue() * 2 >= pages.size() && e.getValue() > 1)
                .map(java.util.Map.Entry::getKey).findFirst().orElse(null);
        return pages.stream().map(p -> header != null && p.startsWith(header) ? p.substring(header.length()).trim() : p)
                .map(PdfText::reflow).toList();
    }

    /**
     * PDF text has a line break at the end of every printed line. Join wrapped lines
     * back into paragraphs, keeping short title-like lines as headings.
     */
    static String reflow(String page) {
        String[] lines = page.split("\n");
        StringBuilder out = new StringBuilder();
        boolean prevEnded = true;
        for (int i = 0; i < lines.length; i++) {
            String l = lines[i].trim();
            if (l.isEmpty()) {
                out.append("\n");
                prevEnded = true;
                continue;
            }
            boolean ends = l.matches(".*[.!?:;]$");
            boolean heading = prevEnded && !ends && l.length() < 70 && i + 1 < lines.length;
            if (out.length() > 0) out.append(prevEnded || heading ? "\n" : " ");
            out.append(l);
            prevEnded = ends || heading;
        }
        return out.toString().replaceAll("\n{3,}", "\n\n").trim();
    }

    static String clean(String s) {
        return s.replace("\r", "")
                .replaceAll("-\\n(?=[a-z])", "")      // re-join hyphenated words
                .replaceAll("[ \\t\\x0B\\f]+", " ")
                .replaceAll("\\n{3,}", "\n\n")
                .trim();
    }

    /** Splits a page into ~maxChars chunks on paragraph/sentence boundaries, with a little overlap. */
    public static List<String> chunk(String page, int maxChars, int overlap) {
        List<String> out = new ArrayList<>();
        if (page.isBlank()) return out;
        String[] sentences = page.split("(?<=[.!?])\\s+|\\n\\n");
        StringBuilder cur = new StringBuilder();
        for (String s : sentences) {
            if (cur.length() + s.length() > maxChars && cur.length() > 0) {
                out.add(cur.toString().trim());
                String tail = cur.length() > overlap ? cur.substring(cur.length() - overlap) : cur.toString();
                int sp = tail.indexOf(' ');
                cur = new StringBuilder(sp > 0 ? tail.substring(sp + 1) : tail).append(' ');
            }
            cur.append(s).append(' ');
        }
        if (!cur.toString().isBlank()) out.add(cur.toString().trim());
        return out;
    }

    /** Builds a simple text PDF. Used to create the demo account's sample notes. */
    public static byte[] write(String title, List<String> pages) throws IOException {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            for (String text : pages) {
                PDPage page = new PDPage(PDRectangle.A4);
                doc.addPage(page);
                try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                    float y = 790;
                    cs.beginText();
                    cs.setFont(bold, 10);
                    cs.newLineAtOffset(50, y);
                    cs.showText(title);
                    cs.setFont(regular, 11);
                    cs.newLineAtOffset(0, -28);
                    for (String para : text.split("\n")) {
                        boolean heading = para.startsWith("# ");
                        cs.setFont(heading ? bold : regular, heading ? 13 : 11);
                        for (String line : wrap(heading ? para.substring(2) : para, heading ? 70 : 88)) {
                            cs.showText(line);
                            cs.newLineAtOffset(0, -15);
                        }
                        cs.newLineAtOffset(0, -6);
                    }
                    cs.endText();
                }
            }
            doc.save(out);
            return out.toByteArray();
        }
    }

    private static List<String> wrap(String s, int width) {
        List<String> lines = new ArrayList<>();
        StringBuilder line = new StringBuilder();
        for (String w : s.split(" ")) {
            if (line.length() + w.length() + 1 > width) {
                lines.add(line.toString());
                line = new StringBuilder();
            }
            if (!line.isEmpty()) line.append(' ');
            line.append(w);
        }
        lines.add(line.toString());
        return lines;
    }
}
