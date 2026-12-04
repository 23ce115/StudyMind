import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Library from "./pages/Library";
import Chat from "./pages/Chat";
import Flashcards from "./pages/Flashcards";
import Quizzes from "./pages/Quizzes";
import StudyPlan from "./pages/StudyPlan";
import Calendar from "./pages/Calendar";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import Onboarding from "./pages/Onboarding";
import MindMaps from "./pages/MindMaps";
import { Privacy, Terms } from "./pages/Legal";
import { ResetPassword, VerifyEmail } from "./pages/AuthLinks";
import { auth, usingBackend } from "./api";

export default function App() {
  const loc = useLocation();
  // Public pages: open without signing in.
  if (loc.pathname === "/privacy") return <Privacy />;
  if (loc.pathname === "/terms") return <Terms />;
  if (loc.pathname === "/verify-email") return <VerifyEmail />;
  if (loc.pathname === "/reset-password") return <ResetPassword />;
  if (loc.pathname === "/login") return usingBackend ? <Login /> : <Navigate to="/" replace />;
  if (!auth.signedIn()) return <Navigate to="/login" replace />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/library" element={<Library />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/chat/:chatId" element={<Chat />} />
        <Route path="/flashcards" element={<Flashcards />} />
        <Route path="/quizzes" element={<Quizzes />} />
        <Route path="/quizzes/:quizId" element={<Quizzes />} />
        <Route path="/study-plan" element={<StudyPlan />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/mind-maps" element={<MindMaps />} />
        <Route path="/mind-maps/:mapId" element={<MindMaps />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
