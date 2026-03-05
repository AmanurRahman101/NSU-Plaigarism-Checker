import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import CheckPage from "./pages/CheckPage";
import AdminPanel from "./pages/AdminPanel";
import MyReferences from "./pages/MyReferences";
import History from "./pages/History";
import { Toaster } from "react-hot-toast";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <div className="min-h-screen bg-slate-100 dark:bg-[#09090b] flex flex-col transition-colors">
            <Navbar />
            <main className="flex-1">
              <ErrorBoundary label="Page failed to load">
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route
                    path="/"
                    element={
                      <ProtectedRoute>
                        <Dashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/check"
                    element={
                      <ProtectedRoute>
                        <CheckPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/my-references"
                    element={
                      <ProtectedRoute>
                        <MyReferences />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/history"
                    element={
                      <ProtectedRoute>
                        <History />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminPanel />
                      </ProtectedRoute>
                    }
                  />
                </Routes>
              </ErrorBoundary>
            </main>
            <Footer />
            <Toaster position="bottom-right" />
          </div>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
