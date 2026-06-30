import React, { useState } from "react";
import { motion } from "motion/react";
import { LogIn, UserPlus, Shield, Award, Sparkles, AlertCircle, CheckCircle } from "lucide-react";
import { User } from "../types";

interface AuthPageProps {
  onLoginSuccess: (user: User) => void;
}

export default function AuthPage({ onLoginSuccess }: AuthPageProps) {
  const [isLogin, setIsLogin] = useState<boolean>(true);
  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [role, setRole] = useState<"applicant" | "reviewer">("applicant");
  
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    if (!email || !password || (!isLogin && !name)) {
      setError("Please fill in all required fields.");
      setLoading(false);
      return;
    }

    try {
      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/signup";
      const payload = isLogin 
        ? { email, password } 
        : { name, email, password, role };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Authentication failed. Please try again.");
      }

      if (isLogin) {
        onLoginSuccess(data);
      } else {
        setSuccess("Account registered successfully! Switching to Login...");
        setTimeout(() => {
          setIsLogin(true);
          setPassword("");
          setError(null);
          setSuccess(null);
        }, 1500);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (roleType: "applicant" | "reviewer") => {
    setError(null);
    setSuccess(null);
    setLoading(true);

    // Setup typical demo accounts
    const demoEmail = roleType === "applicant" ? "jane.applicant@example.com" : "chief.reviewer@example.com";
    const demoPassword = "demopassword123";
    const demoName = roleType === "applicant" ? "Jane Doe" : "Dr. Raymond Vance";

    try {
      // Try to log in first
      let response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: demoEmail, password: demoPassword }),
      });

      let data = await response.json();

      if (!response.ok) {
        // If login fails (doesn't exist), sign them up first
        response = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: demoName,
            email: demoEmail,
            password: demoPassword,
            role: roleType
          }),
        });

        if (!response.ok) {
          throw new Error("Demo account setup failed.");
        }

        // Now log in
        response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: demoEmail, password: demoPassword }),
        });
        data = await response.json();
      }

      onLoginSuccess(data);
    } catch (err: any) {
      setError("Failed to run demo login: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="auth-page-container" className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Visual Side Banner */}
      <div className="md:w-1/2 bg-slate-900 text-white p-8 md:p-16 flex flex-col justify-between relative overflow-hidden select-none">
        <div className="absolute inset-0 bg-radial from-emerald-500/10 via-slate-900 to-slate-950 opacity-90 z-0" />
        
        {/* Abstract design elements */}
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl" />

        <div className="relative z-10 flex items-center space-x-3">
          <div className="bg-emerald-500 p-2.5 rounded-xl text-slate-950 shadow-lg shadow-emerald-500/20">
            <Award className="w-6 h-6" />
          </div>
          <span className="font-sans font-bold tracking-tight text-xl text-emerald-400">GrantPortal</span>
        </div>

        <div className="relative z-10 my-auto py-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="text-3xl md:text-5xl font-sans font-bold leading-tight tracking-tight">
              Empowering projects that shape our collective future.
            </h1>
            <p className="mt-6 text-slate-400 text-base md:text-lg max-w-lg leading-relaxed font-sans">
              Apply for high-impact social, tech, and ecological grants. Reviewers can leverage instant server-side AI evaluations to review submissions with speed and deep precision.
            </p>
          </motion.div>

          <div className="mt-12 space-y-4">
            <div className="flex items-start space-x-3.5">
              <div className="bg-slate-800 p-1.5 rounded-lg text-emerald-400 mt-0.5">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-sans font-semibold text-slate-200 text-sm md:text-base">AI-Optimized Feedback</h3>
                <p className="text-slate-400 text-xs md:text-sm mt-0.5">Get real-time feedback and critiques from Gemini before final submission.</p>
              </div>
            </div>
            
            <div className="flex items-start space-x-3.5">
              <div className="bg-slate-800 p-1.5 rounded-lg text-emerald-400 mt-0.5">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-sans font-semibold text-slate-200 text-sm md:text-base">Robust Review Flow</h3>
                <p className="text-slate-400 text-xs md:text-sm mt-0.5">Transparent review process with custom scorecards and criteria checkmarks.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-slate-500 text-xs font-mono">
          Grant Portal — Fully persistent JSON-DB platform
        </div>
      </div>

      {/* Auth Form Form Panel */}
      <div className="md:w-1/2 flex items-center justify-center p-6 md:p-16 bg-white">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center md:text-left">
            <h2 className="text-2xl md:text-3xl font-sans font-bold text-slate-900 tracking-tight">
              {isLogin ? "Welcome back" : "Create your portal account"}
            </h2>
            <p className="mt-2 text-sm text-slate-500 font-sans">
              {isLogin ? "Sign in to access your applications or review queue." : "Sign up to start drafting your next grant application."}
            </p>
          </div>

          {/* Quick Demo Login Action Cards */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider text-center md:text-left">
              Quick Test Sign-in
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                id="demo-applicant-btn"
                onClick={() => handleDemoLogin("applicant")}
                className="flex items-center justify-center space-x-2 py-2 px-3 border border-emerald-200 hover:border-emerald-300 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-sans font-medium transition duration-200 hover:bg-emerald-100/60"
              >
                <span>Applicant Demo</span>
              </button>
              <button
                type="button"
                id="demo-reviewer-btn"
                onClick={() => handleDemoLogin("reviewer")}
                className="flex items-center justify-center space-x-2 py-2 px-3 border border-blue-200 hover:border-blue-300 bg-blue-50 text-blue-800 rounded-lg text-xs font-sans font-medium transition duration-200 hover:bg-blue-100/60"
              >
                <span>Reviewer Demo</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div id="auth-error-banner" className="bg-rose-50 border border-rose-100 p-3.5 rounded-lg flex items-start space-x-2 text-rose-800 text-xs">
                <AlertCircle className="w-4.5 h-4.5 shrink-0 mt-0.5 text-rose-500" />
                <span className="font-sans leading-normal">{error}</span>
              </div>
            )}

            {success && (
              <div id="auth-success-banner" className="bg-emerald-50 border border-emerald-100 p-3.5 rounded-lg flex items-start space-x-2 text-emerald-800 text-xs">
                <CheckCircle className="w-4.5 h-4.5 shrink-0 mt-0.5 text-emerald-500" />
                <span className="font-sans leading-normal">{success}</span>
              </div>
            )}

            {!isLogin && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  id="signup-name-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Jane Doe"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition duration-150"
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                id="auth-email-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition duration-150"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans mb-1.5 flex justify-between">
                <span>Password</span>
              </label>
              <input
                type="password"
                id="auth-password-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition duration-150"
                required
              />
            </div>

            {!isLogin && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans mb-2">
                  Portal Role
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <label className={`flex flex-col items-center justify-center p-3.5 border rounded-xl cursor-pointer transition ${role === 'applicant' ? 'border-emerald-500 bg-emerald-50/20 text-emerald-900' : 'border-slate-200 hover:border-slate-300 bg-white text-slate-600'}`}>
                    <input
                      type="radio"
                      name="role"
                      value="applicant"
                      checked={role === "applicant"}
                      onChange={() => setRole("applicant")}
                      className="sr-only"
                    />
                    <Award className={`w-5 h-5 mb-1 ${role === 'applicant' ? 'text-emerald-500' : 'text-slate-400'}`} />
                    <span className="text-xs font-sans font-semibold">Applicant</span>
                    <span className="text-[10px] text-slate-400 font-sans mt-0.5 text-center">Draft and submit proposals</span>
                  </label>
                  
                  <label className={`flex flex-col items-center justify-center p-3.5 border rounded-xl cursor-pointer transition ${role === 'reviewer' ? 'border-emerald-500 bg-emerald-50/20 text-emerald-900' : 'border-slate-200 hover:border-slate-300 bg-white text-slate-600'}`}>
                    <input
                      type="radio"
                      name="role"
                      value="reviewer"
                      checked={role === "reviewer"}
                      onChange={() => setRole("reviewer")}
                      className="sr-only"
                    />
                    <Shield className={`w-5 h-5 mb-1 ${role === 'reviewer' ? 'text-emerald-500' : 'text-slate-400'}`} />
                    <span className="text-xs font-sans font-semibold">Reviewer</span>
                    <span className="text-[10px] text-slate-400 font-sans mt-0.5 text-center">Audit and score applications</span>
                  </label>
                </div>
              </div>
            )}

            <button
              type="submit"
              id="auth-submit-btn"
              disabled={loading}
              className="w-full bg-slate-900 hover:bg-slate-800 disabled:bg-slate-700 text-white py-3 px-4 rounded-lg font-sans font-semibold text-sm transition duration-150 flex items-center justify-center space-x-2 cursor-pointer mt-4"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  {isLogin ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                  <span>{isLogin ? "Sign In to Portal" : "Register New Account"}</span>
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 text-center">
            <button
              type="button"
              id="toggle-auth-mode-btn"
              onClick={() => {
                setIsLogin(!isLogin);
                setError(null);
                setSuccess(null);
              }}
              className="text-sm font-sans font-medium text-emerald-600 hover:text-emerald-700 transition"
            >
              {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
