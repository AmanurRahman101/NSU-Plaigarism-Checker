import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";

export default function Navbar() {
  const { isAuthenticated, isAdmin, fullName, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const nav = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    nav("/login");
  };

  const navLinks = (
    <>
      <Link
        to="/"
        className="hover:text-blue-300 transition"
        onClick={() => setMobileOpen(false)}
      >
        Dashboard
      </Link>
      <Link
        to="/check"
        className="hover:text-blue-300 transition"
        onClick={() => setMobileOpen(false)}
      >
        Check
      </Link>
      <Link
        to="/my-references"
        className="hover:text-blue-300 transition"
        onClick={() => setMobileOpen(false)}
      >
        My References
      </Link>
      <Link
        to="/history"
        className="hover:text-blue-300 transition"
        onClick={() => setMobileOpen(false)}
      >
        History
      </Link>
      {isAdmin && (
        <Link
          to="/admin"
          className="hover:text-blue-300 transition"
          onClick={() => setMobileOpen(false)}
        >
          Admin
        </Link>
      )}
    </>
  );

  return (
    <nav className="bg-gradient-to-r from-slate-900 to-slate-800 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-wide">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <span className="hidden sm:inline">NSU Plagiarism Checker</span>
        </Link>

        {isAuthenticated && (
          <>
            {/* Desktop links */}
            <div className="hidden md:flex items-center gap-6 text-sm">
              {navLinks}
              <span className="text-slate-500">|</span>
              {/* Dark mode toggle */}
              <button
                onClick={toggle}
                className="text-slate-300 hover:text-yellow-300 transition"
                title={dark ? "Light mode" : "Dark mode"}
              >
                {dark ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                )}
              </button>
              <span className="text-slate-300">{fullName}</span>
              <button
                onClick={handleLogout}
                className="bg-red-600 hover:bg-red-700 px-3 py-1 rounded text-xs transition"
              >
                Logout
              </button>
            </div>

            {/* Mobile hamburger */}
            <button
              className="md:hidden text-white p-1"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </>
        )}
      </div>

      {/* Mobile menu */}
      {isAuthenticated && mobileOpen && (
        <div className="md:hidden border-t border-slate-700 px-4 py-3 space-y-3 text-sm bg-slate-800">
          {navLinks}
          <div className="flex items-center justify-between pt-2 border-t border-slate-700">
            <div className="flex items-center gap-3">
              <span className="text-slate-300">{fullName}</span>
              <button
                onClick={toggle}
                className="text-slate-300 hover:text-yellow-300 transition"
              >
                {dark ? "Light" : "Dark"}
              </button>
            </div>
            <button
              onClick={() => {
                setMobileOpen(false);
                handleLogout();
              }}
              className="bg-red-600 hover:bg-red-700 px-3 py-1 rounded text-xs transition"
            >
              Logout
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
