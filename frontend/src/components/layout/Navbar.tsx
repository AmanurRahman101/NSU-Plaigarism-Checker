import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function Navbar() {
  const { isAuthenticated, isAdmin, username, logout } = useAuth();
  const nav = useNavigate();

  const handleLogout = () => {
    logout();
    nav("/login");
  };

  return (
    <nav className="bg-slate-900 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link to="/" className="text-lg font-bold tracking-wide">
          NSU Plagiarism Checker
        </Link>

        {isAuthenticated && (
          <div className="flex items-center gap-6 text-sm">
            <Link to="/" className="hover:text-blue-300 transition">
              Dashboard
            </Link>
            <Link to="/check" className="hover:text-blue-300 transition">
              Check
            </Link>
            <Link to="/my-references" className="hover:text-blue-300 transition">
              My References
            </Link>
            {isAdmin && (
              <Link to="/admin" className="hover:text-blue-300 transition">
                Admin
              </Link>
            )}
            <span className="text-slate-400">|</span>
            <span className="text-slate-300">{username}</span>
            <button
              onClick={handleLogout}
              className="bg-red-600 hover:bg-red-700 px-3 py-1 rounded text-xs transition"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
