import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ReactFlow, Background, Controls, Handle, Position } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Graph, Sparkle, Trash, ChatCircle } from "@phosphor-icons/react";
import { api } from "../api";
import { useQuery } from "../lib/store";
import { relTime } from "../lib/dates";
import { Empty, TONES, toast, useAction } from "../components/ui";
import { useDocActions } from "../components/docActions";
import Select from "../components/Select";

const COL = 300; // horizontal gap between levels
const ROW = 66; // vertical gap between leaves

/** Lays the JSON tree out left-to-right: leaves stacked, parents centred on their children. */
function layout(root) {
  const nodes = [];
  const edges = [];
  let leaf = 0;
  const walk = (n, depth, id, tone) => {
    const kids = n.children ?? [];
    const childIds = kids.map((c, i) => {
      const cid = `${id}.${i}`;
      walk(c, depth + 1, cid, depth === 0 ? TONES[i % TONES.length] : tone);
      edges.push({ id: `${id}-${cid}`, source: id, target: cid, type: "smoothstep", className: `edge-${depth === 0 ? TONES[i % TONES.length] : tone}` });
      return cid;
    });
    let y;
    if (!childIds.length) y = leaf++ * ROW;
    else {
      const ys = childIds.map((c) => nodes.find((x) => x.id === c).position.y);
      y = (Math.min(...ys) + Math.max(...ys)) / 2;
    }
    nodes.push({ id, type: "topic", position: { x: depth * COL, y }, data: { label: n.label, page: n.page, depth, tone, leaf: !kids.length } });
  };
  walk(root, 0, "root", "purple");
  return { nodes, edges };
}

function Topic({ data }) {
  return (
    <div className={`mm-node d${Math.min(data.depth, 2)} ${data.depth ? data.tone : ""}`}>
      {data.depth > 0 && <Handle type="target" position={Position.Left} />}
      <span>{data.label}</span>
      {data.page && <em>p.{data.page}</em>}
      {!data.leaf && <Handle type="source" position={Position.Right} />}
    </div>
  );
}
const nodeTypes = { topic: Topic };

function Viewer({ map, doc }) {
  const { nodes, edges } = useMemo(() => layout(map.data), [map]);
  const act = useDocActions();
  return (
    <div className="mm-wrap">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        nodesConnectable={false}
        minZoom={0.2}
        proOptions={{ hideAttribution: true }}
        onNodeClick={(_, n) => doc && n.data.depth > 0 && act.chat(doc, `Explain "${n.data.label}" from my notes`)}
      >
        <Background gap={22} size={1.2} />
        <Controls showInteractive={false} />
      </ReactFlow>
      {doc && (
        <p className="mm-hint">
          <ChatCircle size={14} /> Click any topic to ask StudyMind about it
        </p>
      )}
    </div>
  );
}

export default function MindMaps() {
  const { mapId } = useParams();
  const nav = useNavigate();
  const { data: maps = [] } = useQuery(() => api.mindMaps());
  const { data: docs = [] } = useQuery(() => api.documents());
  const { data: map } = useQuery(() => (mapId ? api.mindMap(mapId) : null), [mapId]);
  const ready = docs.filter((d) => d.status === "ready");
  const [docId, setDocId] = useState("");
  const [run, busy] = useAction();
  const current = mapId ? map : null;

  const generate = () =>
    run(async () => {
      const { id } = await api.generateMindMap(docId || ready[0]?.id);
      nav(`/mind-maps/${id}`);
    }, "Mind map ready.");

  return (
    <div className="mindmaps">
      <div className="page-head">
        <div>
          <h1>Mind maps</h1>
          <p className="muted lead">See how the ideas in your notes connect. Each branch links back to its page.</p>
        </div>
        <div className="row">
          <Select
            className="mm-pick"
            ariaLabel="Document"
            placeholder={ready.length ? "Choose a document…" : "Upload a PDF first"}
            value={docId || ready[0]?.id || ""}
            onChange={setDocId}
            options={ready.map((d) => ({ value: d.id, label: d.name, tone: "subject", hint: d.subject }))}
          />
          <button className="btn" disabled={busy || !ready.length} onClick={generate}>
            <Sparkle size={16} /> {busy ? "Mapping…" : "Make mind map"}
          </button>
        </div>
      </div>

      <div className="mm-layout">
        <aside className="panel mm-list">
          <div className="panel-head">
            <h3>Your maps</h3>
          </div>
          {maps.length === 0 && <Empty>No mind maps yet.</Empty>}
          {maps.map((m) => (
            <div className={`line ${m.id === mapId ? "on" : ""}`} key={m.id}>
              <i className="ico purple">
                <Graph size={18} />
              </i>
              <Link to={`/mind-maps/${m.id}`}>
                <b>{m.title}</b>
                <small>{relTime(m.createdAt)}</small>
              </Link>
              <button
                className="icon-btn sm"
                aria-label="Delete mind map"
                onClick={() => api.deleteMindMap(m.id).then(() => (m.id === mapId ? nav("/mind-maps") : null), (e) => toast(e.message, "bad"))}
              >
                <Trash size={14} />
              </button>
            </div>
          ))}
        </aside>
        <section className="panel mm-stage">
          {current ? (
            <Viewer map={current} doc={docs.find((d) => d.id === current.docId)} />
          ) : (
            <div className="mm-empty">
              <Graph size={40} />
              <p className="muted">{maps.length ? "Pick a map on the left, or make a new one." : "Pick a document and press “Make mind map”."}</p>
              {maps[0] && (
                <Link className="btn ghost sm" to={`/mind-maps/${maps[0].id}`}>
                  Open latest
                </Link>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
