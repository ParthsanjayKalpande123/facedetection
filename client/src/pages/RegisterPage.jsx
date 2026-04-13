import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/http";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "", adminSecret: "" });
  const [error, setError] = useState("");

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const { data } = await api.post("/auth/register", form);
      login(data.token, data.user);
      navigate(data.user.role === "admin" ? "/admin/dashboard" : "/detector");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed");
    }
  };

  return (
    <section className="card auth-card">
      <h1>Create account</h1>
      <p>Password must include uppercase, lowercase, and number.</p>
      <form onSubmit={onSubmit} className="form-grid">
        <input
          type="text"
          placeholder="Full Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />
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
        <input
          type="password"
          placeholder="Admin secret (optional)"
          value={form.adminSecret}
          onChange={(e) => setForm({ ...form, adminSecret: e.target.value })}
        />
        <button className="btn" type="submit">
          Register
        </button>
      </form>
      {error && <p className="error-text">{error}</p>}
      <p>
        Already have an account? <Link to="/login">Login</Link>
      </p>
    </section>
  );
}
