import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api/http";

export default function AdminDashboardPage() {
  const [payload, setPayload] = useState({ stats: {}, latestSessions: [] });
  const [error, setError] = useState("");

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const { data } = await api.get("/admin/dashboard");
        setPayload(data);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load admin dashboard");
      }
    };

    loadDashboard();
  }, []);

  const emotionChartData = useMemo(() => {
    const bucket = { Anxious: 0, Confused: 0, Proud: 0, Neutral: 0 };
    payload.latestSessions.forEach((item) => {
      const key = item.summary?.dominantEmotion || "Neutral";
      bucket[key] = (bucket[key] || 0) + 1;
    });
    return Object.entries(bucket).map(([emotion, count]) => ({ emotion, count }));
  }, [payload.latestSessions]);

  const confidenceTrend = useMemo(
    () =>
      payload.latestSessions
        .slice()
        .reverse()
        .map((item, index) => ({
          session: index + 1,
          confidence: Math.round(item.summary?.confidenceOverallAvg || 0),
        })),
    [payload.latestSessions]
  );

  return (
    <section className="card">
      <h1>Admin Dashboard</h1>
      {error && <p className="error-text">{error}</p>}
      <div className="stats-grid">
        <article><h3>Users</h3><p>{payload.stats.userCount || 0}</p></article>
        <article><h3>Admins</h3><p>{payload.stats.adminCount || 0}</p></article>
        <article><h3>Total Sessions</h3><p>{payload.stats.sessionCount || 0}</p></article>
      </div>

      <div className="chart-grid">
        <article className="chart-card">
          <h3>Dominant Emotion Distribution</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={emotionChartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="emotion" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="count" fill="#4f8cff" />
            </BarChart>
          </ResponsiveContainer>
        </article>

        <article className="chart-card">
          <h3>Confidence Trend By Session</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={confidenceTrend}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="session" />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="confidence" stroke="#65d69e" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </article>
      </div>

      <h2>Latest Sessions</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Status</th>
              <th>Dominant</th>
              <th>Avg Confidence</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {payload.latestSessions.map((item) => (
              <tr key={item._id}>
                <td>{item.userId?.name || "Unknown"}</td>
                <td>{item.status}</td>
                <td>{item.summary?.dominantEmotion || "Neutral"}</td>
                <td>{Math.round(item.summary?.confidenceOverallAvg || 0)}%</td>
                <td>{new Date(item.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
