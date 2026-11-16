import { useCallback, useEffect, useState } from "react";
import { fetchHealth, type HealthPayload } from "./api.ts";

type State =
  | { status: "loading" }
  | { status: "ready"; health: HealthPayload }
  | { status: "error"; message: string };

export default function App() {
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const health = await fetchHealth();
      setState({ status: "ready", health });
    } catch (error) {
      setState({
        status: "error",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="page">
      <h1>UITivity</h1>
      <p className="subtitle">Backend health check</p>

      {state.status === "loading" && <p>Checking the API…</p>}

      {state.status === "ready" && (
        <dl className="card">
          <dt>API</dt>
          <dd>{state.health.ok ? "up" : "down"}</dd>

          <dt>Database</dt>
          <dd>{state.health.db}</dd>

          <dt>Uptime</dt>
          <dd>{state.health.uptimeSeconds}s</dd>

          <dt>Checked at</dt>
          <dd>{new Date(state.health.timestamp).toLocaleString()}</dd>
        </dl>
      )}

      {state.status === "error" && (
        <div className="card error">
          <p>Could not reach the API.</p>
          <p className="detail">{state.message}</p>
          <p className="detail">Is the backend running on port 3000?</p>
        </div>
      )}

      <button type="button" onClick={() => void load()} disabled={state.status === "loading"}>
        Refresh
      </button>
    </main>
  );
}
