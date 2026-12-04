package com.studymind.config;

import java.security.SecureRandom;

/** Short random ids, like the ones the frontend's sample mode uses. */
public final class Ids {
    private static final SecureRandom RND = new SecureRandom();
    private static final char[] ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789".toCharArray();

    private Ids() {}

    public static String next() {
        char[] out = new char[10];
        for (int i = 0; i < out.length; i++) out[i] = ALPHABET[RND.nextInt(ALPHABET.length)];
        return new String(out);
    }
}
