import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { UploadQueueProvider } from "./context/UploadQueueContext";
import { ReferencesProvider } from "./context/ReferencesContext";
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

function AppShell() {
  const location = useLocation();
  const isLoginPage = location.pathname === "/login";
  const appRoutes = (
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
  );

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#09090b] flex flex-col transition-colors">
      {!isLoginPage && <Navbar />}
      <main className="flex-1">
        <ErrorBoundary label="Page failed to load">
          {isLoginPage ? appRoutes : (
            <UploadQueueProvider>
              <ReferencesProvider>
                {appRoutes}
              </ReferencesProvider>
            </UploadQueueProvider>
          )}
        </ErrorBoundary>
      </main>
      {!isLoginPage && <Footer />}
      <Toaster position="bottom-right" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <AppShell />
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
