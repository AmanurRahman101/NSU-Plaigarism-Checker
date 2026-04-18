import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, Eye, EyeOff, Mail, User, Lock, IdCard, ArrowRight, Sparkles } from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { TokenResponse } from "../types";
import { scaleIn, staggerContainer, staggerItem } from "../lib/animations";

export default function Login() {
  const [isRegister, setIsRegister] = useState(false);
  const [nsuId, setNsuId] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();
  const nsuIdError = "NSU ID must be exactly 10 digits";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^\d{10}$/.test(nsuId)) {
      setError(nsuIdError);
      return;
    }
    setLoading(true);
    try {
      const endpoint = isRegister ? "/auth/register" : "/auth/login";
      const body = isRegister
        ? { nsu_id: nsuId, full_name: fullName, email, password }
        : { nsu_id: nsuId, password };
      const { data } = await api.post<TokenResponse>(endpoint, body);
      login(data);
      nav("/");
    } catch (err: unknown) {
      interface AxiosErr {
        response?: { data?: { detail?: string } };
      }
      const ae = err as AxiosErr;
      setError(ae.response?.data?.detail || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setIsRegister(!isRegister);
    setError("");
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#09090b] overflow-hidden">
      {/* Left Side - Branding */}
      <motion.div
        className="hidden lg:flex lg:w-1/2 xl:w-3/5 relative overflow-hidden"
        initial={{ opacity: 0, x: -50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Animated Gradient Background */}
        <div className="absolute inset-0 gradient-animated" />

        {/* Mesh Gradient Overlay */}
        <div className="absolute inset-0 gradient-mesh opacity-60" />

        {/* Floating Elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <motion.div
            className="absolute top-20 left-20 w-64 h-64 bg-white/10 rounded-full blur-3xl"
            animate={{ y: [0, -20, 0], scale: [1, 1.1, 1] }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute bottom-20 right-20 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl"
            animate={{ y: [0, 30, 0], scale: [1, 0.9, 1] }}
            transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          />
          <motion.div
            className="absolute top-1/2 left-1/2 w-48 h-48 bg-purple-400/20 rounded-full blur-3xl"
            animate={{ x: [0, 20, 0], y: [0, -20, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          />
        </div>

        {/* Content */}
        <div className="relative z-10 flex flex-col justify-center px-16 xl:px-24">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* Logo */}
            <motion.div
              className="flex items-center gap-3 mb-8"
              whileHover={{ scale: 1.02 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
            >
              <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center shadow-lg overflow-hidden p-1.5"><img src="/nsu-logo.svg" alt="NSU Logo" className="w-full h-full object-contain" /></div>
              <span className="text-2xl font-bold text-white tracking-tight">
                NSU Plagiarism Checker
              </span>
            </motion.div>

            {/* Headline */}
            <h1 className="text-5xl xl:text-6xl font-bold text-white leading-tight mb-6">
              Ensure Academic{" "}
              <span className="relative inline-block">
                Integrity
                <motion.svg
                  className="absolute -bottom-2 left-0 w-full"
                  viewBox="0 0 200 8"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1, delay: 1 }}
                >
                  <motion.path
                    d="M0 4 Q50 0, 100 4 T200 4"
                    fill="none"
                    stroke="rgba(255,255,255,0.6)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1, delay: 1 }}
                  />
                </motion.svg>
              </span>
            </h1>

            <p className="text-xl text-white/80 max-w-lg leading-relaxed">
              Advanced AI-powered plagiarism detection for NSU students and faculty.
              Upload, analyze, and verify academic work with confidence.
            </p>

            {/* Feature Pills */}
            <motion.div
              className="flex flex-wrap gap-3 mt-10"
              variants={staggerContainer}
              initial="hidden"
              animate="show"
            >
              {["Semantic Analysis", "Real-time Results", "PDF Support"].map((feature) => (
                <motion.span
                  key={feature}
                  variants={staggerItem}
                  className="px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 text-white/90 text-sm font-medium"
                  whileHover={{ scale: 1.05, backgroundColor: "rgba(255,255,255,0.2)" }}
                  transition={{ type: "spring", stiffness: 400, damping: 20 }}
                >
                  <Sparkles className="w-3.5 h-3.5 inline mr-1.5" />
                  {feature}
                </motion.span>
              ))}
            </motion.div>
          </motion.div>
        </div>
      </motion.div>

      {/* Right Side - Form */}
      <div className="w-full lg:w-1/2 xl:w-2/5 flex items-center justify-center p-6 sm:p-8 lg:p-12 relative">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]">
          <div className="absolute inset-0" style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)`,
            backgroundSize: '24px 24px'
          }} />
        </div>

        <motion.div
          className="w-full max-w-md relative z-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          {/* Mobile Logo */}
          <div className="lg:hidden flex items-center justify-center gap-3 mb-8">
            <div className="w-14 h-14 rounded-xl bg-white flex items-center justify-center shadow-lg shrink-0 p-1.5 border border-slate-100 dark:border-zinc-800"><img src="/nsu-logo.svg" alt="NSU Logo" className="w-full h-full object-contain" /></div>
            <span className="text-xl font-bold text-slate-800 dark:text-zinc-100">
              NSU Plagiarism Checker
            </span>
          </div>

          {/* Glass Card */}
          <motion.div
            className="glass rounded-3xl p-8 sm:p-10 shadow-2xl"
            variants={scaleIn}
            initial="hidden"
            animate="show"
          >
            {/* Header */}
            <div className="text-center mb-8">
              <motion.h2
                className="text-2xl font-bold text-slate-800 dark:text-zinc-100 mb-2"
                layout
              >
                {isRegister ? "Create Account" : "Welcome Back"}
              </motion.h2>
              <motion.p
                className="text-slate-500 dark:text-zinc-400"
                layout
              >
                {isRegister
                  ? "Register with your NSU credentials to get started"
                  : "Sign in to access your dashboard"}
              </motion.p>
              {isRegister && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-xs font-medium"
                >
                  <Sparkles className="w-3 h-3" />
                  First account becomes admin
                </motion.div>
              )}
            </div>

            {/* Error Message */}
            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-sm"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <AnimatePresence mode="wait">
                {isRegister && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4"
                  >
                    {/* Full Name */}
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <User className="w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                      </div>
                      <input
                        type="text"
                        placeholder="Full Name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full pl-12 pr-4 py-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-zinc-900/50 text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                        required
                      />
                    </div>

                    {/* Email */}
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Mail className="w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                      </div>
                      <input
                        type="email"
                        placeholder="Email Address"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-12 pr-4 py-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-zinc-900/50 text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                        required
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* NSU ID */}
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <IdCard className="w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                </div>
                <input
                  type="text"
                  placeholder="NSU ID"
                  value={nsuId}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 10);
                    setNsuId(digitsOnly);
                    if (error) {
                      setError("");
                    }
                  }}
                  inputMode="numeric"
                  pattern="\d{10}"
                  maxLength={10}
                  className="w-full pl-12 pr-4 py-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-zinc-900/50 text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                  required
                  title={nsuIdError}
                  aria-label="NSU ID"
                />
              </div>

              {/* Password */}
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-12 py-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-zinc-900/50 text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200"
                  required
                  aria-label="Password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>

              {/* Password Strength Indicator (Register only) */}
              {isRegister && password.length > 0 && (() => {
                let strength = 0;
                if (password.length >= 6) strength++;
                if (password.length >= 10) strength++;
                if (/[A-Z]/.test(password) && /[a-z]/.test(password)) strength++;
                if (/\d/.test(password)) strength++;
                if (/[^A-Za-z0-9]/.test(password)) strength++;
                const colors = [
                  "bg-red-500", "bg-orange-500", "bg-yellow-500", "bg-blue-500", "bg-emerald-500"
                ];
                const labels = ["Very Weak", "Weak", "Fair", "Good", "Strong"];
                const idx = Math.max(0, strength - 1);
                return (
                  <div className="mt-2">
                    <div className="flex gap-1">
                      {[0,1,2,3,4].map(i => (
                        <div
                          key={i}
                          className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                            i <= idx ? colors[idx] : "bg-slate-200 dark:bg-zinc-700"
                          }`}
                        />
                      ))}
                    </div>
                    <p className={`text-xs mt-1 font-medium ${
                      idx <= 1 ? "text-red-500" : idx <= 2 ? "text-yellow-500" : "text-emerald-500"
                    }`}>
                      {labels[idx]}
                    </p>
                  </div>
                );
              })()}

              {/* Submit Button */}
              <motion.button
                type="submit"
                disabled={loading}
                className="w-full mt-6 py-4 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold shadow-lg shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all duration-200"
                whileHover={{ scale: 1.02, boxShadow: "0 10px 30px rgba(59, 130, 246, 0.4)" }}
                whileTap={{ scale: 0.98 }}
              >
                {loading ? (
                  <motion.div
                    className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  />
                ) : (
                  <>
                    {isRegister ? "Create Account" : "Sign In"}
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </motion.button>
            </form>

            {/* Toggle */}
            <div className="mt-8 text-center">
              <p className="text-slate-500 dark:text-zinc-400 text-sm">
                {isRegister ? "Already have an account?" : "Don't have an account?"}
              </p>
              <motion.button
                type="button"
                onClick={toggleMode}
                className="mt-2 text-blue-600 dark:text-blue-400 font-semibold hover:text-blue-700 dark:hover:text-blue-300 transition-colors inline-flex items-center gap-1"
                whileHover={{ x: 2 }}
              >
                {isRegister ? "Sign in instead" : "Create an account"}
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            </div>
          </motion.div>

          {/* Footer */}
          <motion.p
            className="mt-8 text-center text-slate-400 dark:text-zinc-500 text-xs"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            Your data never leaves the university network
          </motion.p>
        </motion.div>
      </div>
    </div>
  );
}


