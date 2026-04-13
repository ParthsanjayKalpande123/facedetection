import { useEffect, useState } from "react";
import api from "../api/http";
import { useAuth } from "../context/AuthContext";

export default function UserDashboardPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadSessions = async () => {
      try {
        const { data } = await api.get("/sessions/mine");
        setSessions(data.sessions || []);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load sessions");
      }
    };

    loadSessions();
  }, []);

  return (
    <section className="card">
      <h1>Welcome, {user?.name}</h1>
      <p>Run detector sessions and review your recent performance signals.</p>
      {error && <p className="error-text">{error}</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Status</th>
              <th>Dominant</th>
              <th>Confidence</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((session) => (
              <tr key={session._id}>
                <td>{new Date(session.createdAt).toLocaleString()}</td>
                <td>{session.status}</td>
                <td>{session.summary?.dominantEmotion}</td>
                <td>{Math.round(session.summary?.confidenceOverallAvg || 0)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
