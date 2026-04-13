import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="navbar">
      <div className="brand">Stress Detector</div>
      <nav>
        {user && !isAdmin && <Link to="/detector">Start Interview</Link>}
        {user && !isAdmin && <Link to="/user/thank-you">User Page</Link>}
        {isAdmin && <Link to="/admin/dashboard">Admin Dashboard</Link>}
      </nav>
      <div>
        {user ? (
          <button
            className="btn btn-secondary"
            onClick={() => {
              logout();
              navigate("/login");
            }}
          >
            Logout
          </button>
        ) : (
          <>
            <Link to="/login" className="nav-link-btn">Login</Link>
            <Link to="/register" className="nav-link-btn">Register</Link>
          </>
        )}
      </div>
    </header>
  );
}
