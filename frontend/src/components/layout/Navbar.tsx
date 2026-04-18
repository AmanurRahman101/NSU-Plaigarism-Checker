import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Shield, 
  LayoutDashboard, 
  FileSearch, 
  FolderOpen, 
  History, 
  Settings, 
  LogOut, 
  Sun, 
  Moon, 
  Menu, 
  X,
  ChevronDown
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { mobileMenu } from "../../lib/animations";

const navItems = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/check", label: "Check", icon: FileSearch },
  { path: "/my-references", label: "My References", icon: FolderOpen },
  { path: "/history", label: "History", icon: History },
];

export default function Navbar() {
  const { isAuthenticated, isAdmin, fullName, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const nav = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    nav("/login");
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <>
      <motion.nav 
        className="fixed top-0 left-0 right-0 z-50"
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="mx-4 mt-4">
          <div className="glass rounded-2xl px-4 sm:px-6 h-16 flex items-center justify-between shadow-lg">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5 group">
              <motion.div 
                className="w-12 h-12 flex items-center justify-center shrink-0 drop-shadow-md"
                whileHover={{ scale: 1.05, rotate: 5 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: "spring", stiffness: 400, damping: 20 }}
              >
                <img src="/nsu-logo.svg" alt="NSU Logo" className="w-full h-full object-contain" />
              </motion.div>
              <span className="hidden md:block text-base lg:text-lg font-bold tracking-tight bg-gradient-to-r from-slate-800 to-slate-600 dark:from-slate-100 dark:to-slate-300 bg-clip-text text-transparent">
                NSU Plagiarism Checker
              </span>
            </Link>

            {isAuthenticated && (
              <>
                {/* Desktop Navigation */}
                <div className="hidden lg:flex items-center gap-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.path);
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        className={`relative px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 flex items-center gap-2 ${
                          active 
                            ? "text-blue-600 dark:text-blue-400" 
                            : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {item.label}
                        {active && (
                          <motion.div
                            className="absolute inset-0 bg-blue-50 dark:bg-blue-900/20 rounded-xl -z-10"
                            layoutId="navBackground"
                            transition={{ type: "spring", stiffness: 400, damping: 30 }}
                          />
                        )}
                      </Link>
                    );
                  })}

                  {isAdmin && (
                    <Link
                      to="/admin"
                      className={`relative px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 flex items-center gap-2 ${
                        isActive("/admin")
                          ? "text-purple-600 dark:text-purple-400"
                          : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                      }`}
                    >
                      <Settings className="w-4 h-4" />
                      Admin
                      {isActive("/admin") && (
                        <motion.div
                          className="absolute inset-0 bg-purple-50 dark:bg-purple-900/20 rounded-xl -z-10"
                          layoutId="navBackground"
                          transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        />
                      )}
                    </Link>
                  )}
                </div>

                {/* Right Section */}
                <div className="flex items-center gap-2">
                  {/* Theme Toggle */}
                  <motion.button
                    onClick={toggle}
                    className="p-2.5 rounded-xl text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800/50 transition-colors"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={dark ? "dark" : "light"}
                        initial={{ y: -20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 20, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        {dark ? (
                          <Sun className="w-5 h-5" />
                        ) : (
                          <Moon className="w-5 h-5" />
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </motion.button>

                  {/* User Menu - Desktop */}
                  <div className="hidden lg:block relative">
                    <motion.button
                      onClick={() => setUserMenuOpen(!userMenuOpen)}
                      className="flex items-center gap-2 pl-2 pr-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800/50 transition-colors"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-sm font-semibold">
                        {fullName?.charAt(0).toUpperCase() || "U"}
                      </div>
                      <span className="text-sm font-medium text-slate-700 dark:text-zinc-300 max-w-[200px] truncate">
                        {fullName}
                      </span>
                      <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${userMenuOpen ? "rotate-180" : ""}`} />
                    </motion.button>

                    <AnimatePresence>
                      {userMenuOpen && (
                        <>
                          <motion.div
                            className="fixed inset-0 z-40"
                            onClick={() => setUserMenuOpen(false)}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                          />
                          <motion.div
                            className="absolute right-0 mt-2 w-56 glass-strong rounded-xl shadow-xl z-50 overflow-hidden"
                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                          >
                            <div className="p-4 border-b border-slate-200 dark:border-white/10">
                              <p className="font-semibold text-slate-800 dark:text-zinc-100">{fullName}</p>
                              <p className="text-xs text-slate-500 dark:text-zinc-400 capitalize">{isAdmin ? "Administrator" : "User"}</p>
                            </div>
                            <button
                              onClick={handleLogout}
                              className="w-full px-4 py-3 text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors flex items-center gap-2"
                            >
                              <LogOut className="w-4 h-4" />
                              Sign out
                            </button>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Mobile Menu Button */}
                  <motion.button
                    className="lg:hidden p-2.5 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800/50 transition-colors"
                    onClick={() => setMobileOpen(!mobileOpen)}
                    whileTap={{ scale: 0.95 }}
                  >
                    <AnimatePresence mode="wait">
                      {mobileOpen ? (
                        <motion.div
                          key="close"
                          initial={{ rotate: -90, opacity: 0 }}
                          animate={{ rotate: 0, opacity: 1 }}
                          exit={{ rotate: 90, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <X className="w-6 h-6" />
                        </motion.div>
                      ) : (
                        <motion.div
                          key="menu"
                          initial={{ rotate: 90, opacity: 0 }}
                          animate={{ rotate: 0, opacity: 1 }}
                          exit={{ rotate: -90, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <Menu className="w-6 h-6" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </div>
              </>
            )}
          </div>
        </div>
      </motion.nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isAuthenticated && mobileOpen && (
          <motion.div
            className="fixed inset-x-4 top-24 z-40 lg:hidden"
            variants={mobileMenu}
            initial="closed"
            animate="open"
            exit="closed"
          >
            <div className="glass-strong rounded-2xl shadow-xl overflow-hidden">
              {/* User Info */}
              <div className="p-4 border-b border-slate-200 dark:border-white/10 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold">
                  {fullName?.charAt(0).toUpperCase() || "U"}
                </div>
                <div>
                  <p className="font-semibold text-slate-800 dark:text-zinc-100">{fullName}</p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 capitalize">{isAdmin ? "Administrator" : "User"}</p>
                </div>
              </div>

              {/* Navigation Links */}
              <nav className="p-2">
                {navItems.map((item, index) => {
                  const Icon = item.icon;
                  const active = isActive(item.path);
                  return (
                    <motion.div
                      key={item.path}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <Link
                        to={item.path}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                          active
                            ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
                            : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800/50"
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        {item.label}
                      </Link>
                    </motion.div>
                  );
                })}

                {isAdmin && (
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: navItems.length * 0.05 }}
                  >
                    <Link
                      to="/admin"
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                        isActive("/admin")
                          ? "bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400"
                          : "text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800/50"
                      }`}
                    >
                      <Settings className="w-5 h-5" />
                      Admin Panel
                    </Link>
                  </motion.div>
                )}
              </nav>

              {/* Logout */}
              <div className="p-2 border-t border-slate-200 dark:border-white/10">
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    handleLogout();
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors text-sm font-medium"
                >
                  <LogOut className="w-5 h-5" />
                  Sign out
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spacer for fixed navbar */}
      <div className="h-24" />
    </>
  );
}
