import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAction } from "./ui";

/** Shared document actions used by Library, Home and tool shortcuts. */
export function useDocActions() {
  const nav = useNavigate();
  const [run, busy] = useAction();
  return {
    busy,
    chat: (doc, firstQuestion) =>
      run(async () => {
        await api.openDocument(doc.id);
        const { id } = await api.createChat({ title: firstQuestion ? undefined : doc.name.replace(/\.pdf$/i, "").replace(/_/g, " "), docId: doc.id });
        nav(`/chat/${id}`, { state: firstQuestion ? { firstQuestion } : undefined });
      }),
    summarize: (doc) =>
      run(async () => {
        await api.openDocument(doc.id);
        const { id } = await api.createChat({ docId: doc.id });
        nav(`/chat/${id}`, { state: { firstQuestion: `Summarize ${doc.name}` } });
      }),
    cards: (doc) =>
      run(
        async () => {
          const r = await api.generateFlashcards(doc.id);
          nav("/flashcards");
          return r;
        },
        (r) => `Added ${r.added} flashcards from ${doc.name}.`,
      ),
    mindMap: (doc) =>
      run(async () => {
        const { id } = await api.generateMindMap(doc.id);
        nav(`/mind-maps/${id}`);
      }, "Mind map ready."),
    quiz: (doc) =>
      run(async () => {
        const { id } = await api.generateQuiz(doc.id);
        nav(`/quizzes/${id}`);
      }, "Quiz ready."),
  };
}
