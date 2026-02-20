import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { username, role, isAdmin } = useAuth();

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-800">
          Welcome, {username}
        </h1>
        <p className="text-slate-500 mt-1">
          Role: <span className="capitalize font-medium">{role}</span>
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {/* Check card */}
        <Link
          to="/check"
          className="block bg-white border border-slate-200 rounded-xl p-6 shadow hover:shadow-lg transition"
        >
          <h2 className="text-xl font-semibold text-blue-700">
            Check for Plagiarism
          </h2>
          <p className="text-slate-500 mt-2 text-sm">
            Upload a PDF and compare it against the reference corpus. Choose
            which datasets to search.
          </p>
        </Link>

        {/* My References card */}
        <Link
          to="/my-references"
          className="block bg-white border border-slate-200 rounded-xl p-6 shadow hover:shadow-lg transition"
        >
          <h2 className="text-xl font-semibold text-green-700">
            My References
          </h2>
          <p className="text-slate-500 mt-2 text-sm">
            Upload your own reference PDFs to build a private dataset that only
            you can search against.
          </p>
        </Link>

        {/* Admin card */}
        {isAdmin && (
          <Link
            to="/admin"
            className="block bg-white border border-slate-200 rounded-xl p-6 shadow hover:shadow-lg transition"
          >
            <h2 className="text-xl font-semibold text-purple-700">
              Admin Panel
            </h2>
            <p className="text-slate-500 mt-2 text-sm">
              Upload reference papers to the global corpus visible to all users.
            </p>
          </Link>
        )}
      </div>
    </div>
  );
}
