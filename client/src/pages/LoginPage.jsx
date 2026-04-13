import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/http";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const { data } = await api.post("/auth/login", form);
      login(data.token, data.user);
      navigate(data.user.role === "admin" ? "/admin/dashboard" : "/detector");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed");
    }
  };

  return (
    <section className="card auth-card">
      <h1>Login</h1>
      <p>Securely access your stress detector workspace.</p>
      <form onSubmit={onSubmit} className="form-grid">
        <input
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          required
        />
        <input
          type="password"
          placeholder="Password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
        />
        <button className="btn" type="submit">
          Login
        </button>
      </form>
      {error && <p className="error-text">{error}</p>}
      <p>
        New user? <Link to="/register">Create account</Link>
      </p>
    </section>
  );
}
