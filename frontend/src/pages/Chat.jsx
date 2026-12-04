import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowUp, Copy, Quotes, Plus, Cards, Trash, DotsThree, PencilSimple, Check, Sparkle } from "@phosphor-icons/react";
import { api } from "../api";
import { useQuery } from "../lib/store";
import { relTime } from "../lib/dates";
import { Empty, Menu, toast } from "../components/ui";
import { reducedMotion } from "../lib/events";

/** Reveals text word by word, like a live answer. */
function useStream(text, on) {
  const [n, setN] = useState(on ? 0 : Infinity);
  const words = text ? text.split(/(\s+)/) : [];
  useEffect(() => {
    if (!on || reducedMotion()) return setN(Infinity);
    let i = 0;
    const t = setInterval(() => {
      i += 2;
      setN(i);
      if (i >= words.length) clearInterval(t);
    }, 28);
    return () => clearInterval(t);
  }, [on, text]); // eslint-disable-line
  return { shown: n >= words.length ? text : words.slice(0, n).join(""), done: n >= words.length };
}

function Answer({ m, question, docId, fresh }) {
  const { shown, done } = useStream(m.body, fresh);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText([m.heading, m.body].filter(Boolean).join("\n\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const save = async () => {
    await api.addFlashcard({ front: question, back: m.heading ? `${m.heading}. ${m.body.split(". ")[0]}.` : m.body, docId });
    setSaved(true);
    toast("Saved to your flashcards.");
  };
  if (m.kind === "intro") return <p className="msg-ai muted">{m.text}</p>;
  return (
    <div className="msg-ai">
      <span className="ai-badge" aria-hidden="true">
        <Sparkle size={14} weight="fill" />
      </span>
      {m.heading && <h2>{m.heading}</h2>}
      <p className="pre">
        {shown}
        {!done && <i className="caret" />}
      </p>
      {done && m.snippet && (
        <div className="snippet">
          <small className="muted">{m.snippet.label}</small>
          <code>{m.snippet.code}</code>
          <p>{m.snippet.explanation}</p>
        </div>
      )}
      <div className={`msg-actions ${done ? "" : "hide"}`}>
        {m.citation && (
          <span className="cite">
            <Quotes size={12} weight="bold" />
            {m.citation}
          </span>
        )}
        <button className="btn ghost xs" onClick={copy}>
          {copied ? <Check size={14} weight="bold" /> : <Copy size={14} weight="bold" />}
          {copied ? "Copied" : "Copy"}
        </button>
        {question && m.citation && (
          <button className="btn ghost xs" onClick={save} disabled={saved}>
            <Cards size={14} weight="bold" />
            {saved ? "Saved" : "Save as flashcard"}
          </button>
        )}
      </div>
    </div>
  );
}

function ChatList({ chats, current }) {
  const nav = useNavigate();
  return (
    <aside className="chat-list">
      <button className="btn" onClick={() => api.createChat().then(({ id }) => nav(`/chat/${id}`))}>
        <Plus size={16} weight="bold" /> New chat
      </button>
      <nav>
        {chats?.map((c) => (
          <Link key={c.id} to={`/chat/${c.id}`} className={c.id === current ? "on" : ""}>
            <b>{c.title}</b>
            <small>{relTime(c.updatedAt)}</small>
          </Link>
        ))}
      </nav>
    </aside>
  );
}

function Thread({ chatId }) {
  const nav = useNavigate();
  const { state } = useLocation();
  const { data, error } = useQuery(() => api.chat(chatId), [chatId]);
  const { data: docs } = useQuery(() => api.documents());
  const [pending, setPending] = useState(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const end = useRef(null);
  const sentFirst = useRef(false);
  const [freshId, setFreshId] = useState(null);
  const msgs = data?.messages ?? [];

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs.length, pending, busy]);

  const send = async (value) => {
    const t = (value ?? text).trim();
    if (!t || busy) return;
    setText("");
    setBusy(true);
    setPending(t);
    try {
      const reply = await api.send(chatId, t);
      setFreshId(reply?.id);
    } catch (e) {
      toast(e.message, "bad");
      setText(t);
    }
    setPending(null);
    setBusy(false);
  };
  useEffect(() => {
    if (state?.firstQuestion && data && !sentFirst.current) {
      sentFirst.current = true;
      nav(".", { replace: true, state: null });
      send(state.firstQuestion);
    }
  }, [data]); // eslint-disable-line

  if (error) return <Empty>This chat no longer exists. <Link className="link" to="/chat">Back to chats</Link></Empty>;
  if (!data) return null;
  const doc = docs?.find((d) => d.id === data.chat.docId);
  // In backend mode the question only shows up once the reply arrives, so echo it meanwhile.
  const lastUser = msgs.findLast((m) => m.role === "user");
  const showPending = pending && lastUser?.text !== pending;

  return (
    <div className="chat">
      <div className="chat-head">
        <div>
          {renaming ? (
            <input
              className="input title-input"
              defaultValue={data.chat.title}
              autoFocus
              onBlur={(e) => {
                setRenaming(false);
                if (e.target.value.trim()) api.renameChat(chatId, e.target.value.trim());
              }}
              onKeyDown={(e) => e.key === "Enter" && e.target.blur()}
            />
          ) : (
            <h2>{data.chat.title}</h2>
          )}
          <p className="muted">
            {doc ? `Answers from ${doc.name}` : "Answers from your whole library"}, with page citations.
          </p>
        </div>
        <Menu
          icon={<DotsThree size={20} weight="bold" />}
          items={[
            { label: "Rename", icon: <PencilSimple size={16} />, onClick: () => setRenaming(true) },
            {
              label: "Delete chat",
              icon: <Trash size={16} />,
              danger: true,
              onClick: () => api.deleteChat(chatId).then(() => nav("/chat")),
            },
          ]}
        />
      </div>
      <div className="thread">
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div className="msg-user" key={m.id}>
              {m.text}
            </div>
          ) : (
            <Answer key={m.id} m={m} fresh={m.id === freshId} question={msgs[i - 1]?.role === "user" ? msgs[i - 1].text : null} docId={data.chat.docId} />
          ),
        )}
        {showPending && <div className="msg-user">{pending}</div>}
        {busy && (
          <p className="typing" role="status">
            <span className="dots"><i /><i /><i /></span> Reading your notes…
          </p>
        )}
        {msgs.length <= 1 && !busy && (
          <div className="suggest">
            {["Explain BCNF with an example", "Deadlock avoidance vs detection", "What causes overfitting?"].map((s) => (
              <button key={s} className="chip" onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        <div ref={end} />
      </div>
      <form
        className="card compose"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          placeholder={msgs.length > 1 ? "Ask a follow-up question" : "Ask a question about your notes"}
          value={text}
          aria-label="Message"
          onChange={(e) => setText(e.target.value)}
          autoFocus
        />
        <button className="btn" aria-label="Send" disabled={busy || !text.trim()}>
          <ArrowUp size={16} weight="bold" />
        </button>
      </form>
    </div>
  );
}

function NewChat() {
  const nav = useNavigate();
  const { state } = useLocation();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api.createChat().then(({ id }) => nav(`/chat/${id}`, { replace: true, state }));
  }, []); // eslint-disable-line
  return null;
}

export default function Chat() {
  const { chatId } = useParams();
  const { data: chats } = useQuery(() => api.chats());
  if (chatId === "new") return <NewChat />;
  if (!chatId && chats?.length) return <Navigate to={`/chat/${chats[0].id}`} replace />;
  return (
    <div className="chat-page">
      <ChatList chats={chats} current={chatId} />
      {chatId ? <Thread key={chatId} chatId={chatId} /> : chats && <Empty>No chats yet. Start one with “New chat”.</Empty>}
    </div>
  );
}
