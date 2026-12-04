import { api } from "../api";
import { useQuery } from "../lib/store";
import LibraryPanel from "../components/LibraryPanel";

export default function Library() {
  const { data, error } = useQuery(() => api.documents());
  return (
    <>
      <h1>Library</h1>
      <p className="muted lead">All your uploaded notes in one place.</p>
      {error && (
        <p className="pill low_confidence" role="alert">
          Could not load documents: {error}
        </p>
      )}
      <div style={{ marginTop: 24 }}>
        <LibraryPanel documents={data} title={`${data?.length ?? 0} documents`} />
      </div>
    </>
  );
}
