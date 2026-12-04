import { Link } from "react-router-dom";
import { ArrowLeft } from "@phosphor-icons/react";

// Edit these in frontend/.env (or in Vercel's environment variables).
const OPERATOR = import.meta.env.VITE_OPERATOR_NAME || "the StudyMind team";
const CONTACT = import.meta.env.VITE_CONTACT_EMAIL || "support@example.com";
const UPDATED = "4 December 2026";

function LegalPage({ title, children }) {
  return (
    <div className="legal">
      <Link to="/" className="btn ghost sm">
        <ArrowLeft size={16} /> Back to StudyMind
      </Link>
      <h1>{title}</h1>
      <p className="muted">Last updated {UPDATED}</p>
      {children}
      <p className="muted legal-foot">
        Questions? Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
      </p>
    </div>
  );
}

export function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        StudyMind is a study planner run by {OPERATOR}. This page explains what we collect, why, and the choices you have. We
        wrote it in plain language on purpose.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li><b>Account details:</b> your name, email, course (if you add it) and a scrambled (hashed) password. If you use Google sign-in, we get your name, email and profile picture from Google, never your Google password.</li>
        <li><b>Study content:</b> the notes you upload (PDF or text), the text we extract from them, and your chats, flashcards, quizzes, mind maps, exams, timetable and study plan.</li>
        <li><b>Usage:</b> XP, study minutes, quiz scores and how many AI actions you used today (for the daily limit).</li>
        <li><b>Technical data:</b> error reports (without your notes) and standard server logs, such as IP address and browser type, kept for security.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To run the app: build your plan, search your notes and answer your questions.</li>
        <li>To send account emails: confirming your email and resetting your password. No marketing emails unless you opt in.</li>
        <li>To keep the service safe and working: rate limits, abuse prevention and fixing bugs.</li>
      </ul>
      <p>We don't sell your data and we don't show ads.</p>

      <h2>AI processing</h2>
      <p>
        When you chat with your notes or generate flashcards, quizzes or mind maps, the relevant parts of your notes are sent to our AI
        provider (Google Gemini) to produce the answer. Depending on the plan we use, the provider may keep or review these requests
        under its own terms. Please don't upload anything you wouldn't want processed this way, such as passwords, ID documents or
        health records.
      </p>

      <h2>Who else handles your data</h2>
      <p>We use trusted services to run StudyMind. They only process data to provide their service to us:</p>
      <ul>
        <li>Hosting and database: Vercel, Render and Neon</li>
        <li>File storage: Cloudflare R2</li>
        <li>AI: Google (Gemini API)</li>
        <li>Email delivery: our SMTP provider (for example Brevo)</li>
        <li>Error tracking: Sentry</li>
        <li>Sign-in: Google, if you choose "Continue with Google"</li>
      </ul>
      <p>Some of these services store data outside India.</p>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account exists. When you delete your account (Settings, then Delete account), we delete your
        profile, notes, files and study data right away. Backups and logs that may contain them are removed within 30 days.
      </p>

      <h2>Your rights</h2>
      <p>
        You can see and change your details in Settings, delete individual notes at any time, and delete your whole account. You can
        also email us to ask for a copy of your data, a correction, or to raise a complaint. Under India's Digital Personal Data
        Protection Act, 2023 and similar laws, you can contact us as the party responsible for your data at the email below.
      </p>

      <h2>Children</h2>
      <p>StudyMind is meant for college and university students. If you are under 18, please use it only with a parent's or guardian's permission.</p>

      <h2>Security</h2>
      <p>All traffic uses HTTPS. Passwords are hashed with bcrypt. Your notes are only visible to your account. No system is perfectly secure, but we work to protect your data and will tell you if a breach affects you.</p>

      <h2>Changes</h2>
      <p>If we change this policy in a way that matters, we'll show a notice in the app before it takes effect.</p>
    </LegalPage>
  );
}

export function Terms() {
  return (
    <LegalPage title="Terms of Use">
      <p>
        These terms are an agreement between you and {OPERATOR} for using StudyMind. By creating an account, you agree to them.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>Give a real email address and keep your password private. You're responsible for what happens in your account.</li>
        <li>One person per account. If you're under 18, use StudyMind only with a parent's or guardian's permission.</li>
      </ul>

      <h2>Your content</h2>
      <p>
        You own the notes you upload. You give us permission to store and process them only to run StudyMind for you (for example, to
        search them and send parts of them to our AI provider). Only upload material you have the right to use, such as your own notes
        or material your institution shares with you for study.
      </p>

      <h2>Fair use</h2>
      <ul>
        <li>Free accounts have daily limits on AI actions and uploads. We may change these limits.</li>
        <li>Don't misuse the service: no hacking, scraping, automated sign-ups, spam, or uploading illegal or harmful content.</li>
        <li>We may suspend accounts that break these rules.</li>
      </ul>

      <h2>AI answers can be wrong</h2>
      <p>
        StudyMind uses AI to answer questions and make study material from your notes. It can make mistakes. Always check important
        facts against your textbooks, notes and teachers. StudyMind is a study aid, not a replacement for them, and we're not
        responsible for exam results.
      </p>

      <h2>The service</h2>
      <p>
        StudyMind is provided "as is". We work to keep it running but can't promise it will always be available or error-free. We may
        change or stop features. If we ever shut StudyMind down, we'll give you notice so you can save what you need.
      </p>

      <h2>Limitation of liability</h2>
      <p>To the extent the law allows, we aren't liable for indirect losses or lost data arising from your use of StudyMind.</p>

      <h2>Ending your account</h2>
      <p>You can delete your account at any time in Settings. We may close accounts that break these terms.</p>

      <h2>Changes and law</h2>
      <p>We may update these terms and will tell you in the app before major changes take effect. These terms are governed by the laws of India.</p>
    </LegalPage>
  );
}
