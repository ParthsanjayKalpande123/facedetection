import { useNavigate } from "react-router-dom";

export default function UserThankYouPage() {
  const navigate = useNavigate();

  return (
    <section className="card thank-you-card">
      <h1>Your interview is done. Thank you.</h1>
      <p>Your session is complete. Admin can review analytics on the dashboard.</p>
      <button className="btn" onClick={() => navigate("/detector")}>Start New Interview</button>
    </section>
  );
}
