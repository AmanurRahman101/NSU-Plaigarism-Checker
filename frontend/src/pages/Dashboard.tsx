import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { 
  FileSearch, 
  FolderOpen, 
  History, 
  Settings, 
  ArrowUpRight, 
  TrendingUp,
  Clock,
  FileText,
  AlertCircle,
  CheckCircle2
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../api/client";
import type { CheckHistoryItem } from "../types";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
    },
  },
};

export default function Dashboard() {
  const { fullName, isAdmin } = useAuth();
  const [recentChecks, setRecentChecks] = useState<CheckHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<CheckHistoryItem[]>("/check/history")
      .then(({ data }) => setRecentChecks(data.slice(0, 5)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const pctColor = (pct: number) => {
    if (pct >= 50) return "text-red-500";
    if (pct >= 25) return "text-amber-500";
    if (pct > 0) return "text-blue-500";
    return "text-emerald-500";
  };

  const pctBg = (pct: number) => {
    if (pct >= 50) return "bg-red-50 dark:bg-red-900/20";
    if (pct >= 25) return "bg-amber-50 dark:bg-amber-900/20";
    if (pct > 0) return "bg-blue-50 dark:bg-blue-900/20";
    return "bg-emerald-50 dark:bg-emerald-900/20";
  };

  const cards = [
    {
      title: "Check for Plagiarism",
      description: "Upload a PDF and compare it against the reference corpus",
      icon: FileSearch,
      to: "/check",
      color: "from-blue-500 to-blue-600",
      bgColor: "bg-blue-50 dark:bg-blue-900/20",
      iconColor: "text-blue-600 dark:text-blue-400",
      size: "large",
    },
    {
      title: "My References",
      description: "Manage your private reference dataset",
      icon: FolderOpen,
      to: "/my-references",
      color: "from-emerald-500 to-emerald-600",
      bgColor: "bg-emerald-50 dark:bg-emerald-900/20",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      size: "normal",
    },
    {
      title: "Check History",
      description: "Review past plagiarism reports",
      icon: History,
      to: "/history",
      color: "from-amber-500 to-amber-600",
      bgColor: "bg-amber-50 dark:bg-amber-900/20",
      iconColor: "text-amber-600 dark:text-amber-400",
      size: "normal",
    },
    ...(isAdmin ? [{
      title: "Admin Panel",
      description: "Manage global corpus and users",
      icon: Settings,
      to: "/admin",
      color: "from-purple-500 to-purple-600",
      bgColor: "bg-purple-50 dark:bg-purple-900/20",
      iconColor: "text-purple-600 dark:text-purple-400",
      size: "normal" as const,
    }] : []),
  ];

  const statThemes: Record<string, { bg: string; text: string }> = {
    blue: { bg: "bg-blue-50 dark:bg-blue-900/20", text: "text-blue-600 dark:text-blue-400" },
    purple: { bg: "bg-purple-50 dark:bg-purple-900/20", text: "text-purple-600 dark:text-purple-400" },
    amber: { bg: "bg-amber-50 dark:bg-amber-900/20", text: "text-amber-600 dark:text-amber-400" },
    emerald: { bg: "bg-emerald-50 dark:bg-emerald-900/20", text: "text-emerald-600 dark:text-emerald-400" },
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-8"
      >
        {/* Welcome Section */}
        <motion.div variants={itemVariants} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 dark:from-black dark:to-zinc-900 p-8 sm:p-10 text-white shadow-xl">
          <div className="absolute inset-0 opacity-30">
            <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl" />
          </div>
          <div className="relative z-10">
            <motion.div 
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm text-sm font-medium mb-4"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {isAdmin ? "Administrator" : "Student"} Account
            </motion.div>
            <h1 className="text-3xl sm:text-4xl font-bold mb-2">
              Welcome back, {fullName?.split(" ")[0]}
            </h1>
            <p className="text-slate-300 text-lg max-w-xl">
              Ready to ensure your academic work meets the highest integrity standards?
            </p>
          </div>
        </motion.div>

        {/* Quick Stats */}
        <motion.div variants={itemVariants} className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Total Checks", value: recentChecks.length, icon: FileText, color: "blue" },
            { label: "This Month", value: recentChecks.filter(c => new Date(c.created_at).getMonth() === new Date().getMonth()).length, icon: Clock, color: "purple" },
            { label: "Avg Score", value: recentChecks.length > 0 ? Math.round(recentChecks.reduce((a, b) => a + b.overall_plagiarism_percent, 0) / recentChecks.length) + "%" : "N/A", icon: TrendingUp, color: "amber" },
            { label: "Clean Docs", value: recentChecks.filter(c => c.overall_plagiarism_percent === 0).length, icon: CheckCircle2, color: "emerald" },
          ].map((stat, index) => {
            const Icon = stat.icon;
            const theme = statThemes[stat.color];
            return (
              <motion.div
                key={stat.label}
                className="glass rounded-2xl p-4 sm:p-5"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + index * 0.1 }}
                whileHover={{ y: -2, transition: { duration: 0.2 } }}
              >
                <div className={`w-10 h-10 rounded-xl ${theme.bg} flex items-center justify-center mb-3`}>
                  <Icon className={`w-5 h-5 ${theme.text}`} />
                </div>
                <p className="text-2xl font-bold text-slate-800 dark:text-zinc-100">{stat.value}</p>
                <p className="text-sm text-slate-500 dark:text-zinc-400">{stat.label}</p>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Bento Grid */}
        <motion.div variants={itemVariants}>
          <h2 className="text-xl font-bold text-slate-800 dark:text-zinc-100 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((card, index) => {
              const Icon = card.icon;
              const isLarge = card.size === "large";
              return (
                <motion.div
                  key={card.to}
                  className={`${isLarge ? "sm:col-span-2 lg:row-span-2" : ""}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + index * 0.1 }}
                >
                  <Link to={card.to}>
                    <motion.div
                      className={`group relative h-full glass rounded-2xl p-6 overflow-hidden ${isLarge ? "min-h-[200px] lg:min-h-[280px]" : ""}`}
                      whileHover={{ y: -4, transition: { duration: 0.2 } }}
                      whileTap={{ scale: 0.98 }}
                    >
                      {/* Background Gradient */}
                      <div className={`absolute inset-0 bg-gradient-to-br ${card.color} opacity-0 group-hover:opacity-5 transition-opacity duration-300`} />
                      
                      {/* Icon */}
                      <div className={`w-12 h-12 rounded-xl ${card.bgColor} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                        <Icon className={`w-6 h-6 ${card.iconColor}`} />
                      </div>

                      {/* Content */}
                      <h3 className="text-lg font-bold text-slate-800 dark:text-zinc-100 mb-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {card.title}
                      </h3>
                      <p className="text-slate-500 dark:text-zinc-400 text-sm leading-relaxed">
                        {card.description}
                      </p>

                      {/* Arrow */}
                      <div className="absolute bottom-6 right-6 w-10 h-10 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-x-2 group-hover:translate-x-0">
                        <ArrowUpRight className="w-5 h-5 text-slate-600 dark:text-zinc-400" />
                      </div>
                    </motion.div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* Recent Checks */}
        {recentChecks.length > 0 && (
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-slate-800 dark:text-zinc-100">Recent Checks</h2>
              <Link 
                to="/history" 
                className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors flex items-center gap-1"
              >
                View all
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="glass rounded-2xl overflow-hidden">
              <div className="divide-y divide-slate-200 dark:divide-white/10">
                {recentChecks.map((item, index) => (
                  <motion.div
                    key={item.id}
                    className="p-4 sm:p-5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition-colors"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 + index * 0.05 }}
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className={`w-10 h-10 rounded-xl ${pctBg(item.overall_plagiarism_percent)} flex items-center justify-center flex-shrink-0`}>
                        <FileText className={`w-5 h-5 ${pctColor(item.overall_plagiarism_percent)}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 dark:text-zinc-100 truncate">
                          {item.document_name}
                        </p>
                        <p className="text-sm text-slate-500 dark:text-zinc-400">
                          {new Date(item.created_at).toLocaleDateString("en-US", { 
                            month: "short", 
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className={`text-lg font-bold ${pctColor(item.overall_plagiarism_percent)}`}>
                          {item.overall_plagiarism_percent}%
                        </span>
                        <p className="text-xs text-slate-400 dark:text-zinc-500">
                          {item.total_flagged} flagged
                        </p>
                      </div>
                      <Link
                        to="/history"
                        className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-700 transition-colors"
                      >
                        <ArrowUpRight className="w-5 h-5 text-slate-400 dark:text-zinc-500" />
                      </Link>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Empty State */}
        {recentChecks.length === 0 && !loading && (
          <motion.div 
            variants={itemVariants}
            className="glass rounded-2xl p-12 text-center"
          >
            <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-slate-400 dark:text-zinc-500" />
            </div>
            <h3 className="text-lg font-semibold text-slate-800 dark:text-zinc-100 mb-2">
              No checks yet
            </h3>
            <p className="text-slate-500 dark:text-zinc-400 mb-6 max-w-md mx-auto">
              Start by uploading a document to check for plagiarism against our reference corpus.
            </p>
            <Link
              to="/check"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors"
            >
              <FileSearch className="w-5 h-5" />
              Start Your First Check
            </Link>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
