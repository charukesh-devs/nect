import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle,
  Clock,
  Coins,
  FileText,
  Filter,
  LogOut,
  PlusCircle,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  User as UserIcon,
  XCircle,
  ChevronRight,
  Plus,
  Trash2,
  AlertCircle,
  Shield
} from "lucide-react";
import AuthPage from "./components/AuthPage";
import { User, Grant, Application, ApplicationAnswer, AIReview } from "./types";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filter and Navigation States
  const [activeTab, setActiveTab] = useState<"grants" | "my-applications" | "create-grant">("grants");
  const [selectedGrant, setSelectedGrant] = useState<Grant | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<Application | null>(null);
  
  // Grant Creation Form (Reviewers only)
  const [newGrantTitle, setNewGrantTitle] = useState("");
  const [newGrantDesc, setNewGrantDesc] = useState("");
  const [newGrantSponsor, setNewGrantSponsor] = useState("");
  const [newGrantCategory, setNewGrantCategory] = useState("Environment");
  const [newGrantBudget, setNewGrantBudget] = useState("20000");
  const [newGrantDeadline, setNewGrantDeadline] = useState("2026-12-31");
  const [newGrantEligibility, setNewGrantEligibility] = useState("");
  const [customQuestions, setCustomQuestions] = useState<{ label: string; type: "short" | "long" | "number"; required: boolean }[]>([
    { label: "Briefly explain how your team will implement this project", type: "long", required: true },
    { label: "Provide a detailed itemized cost breakdown", type: "long", required: true }
  ]);

  // Application Form Answers
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [savingDraft, setSavingDraft] = useState(false);
  const [submittingApp, setSubmittingApp] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  // Reviewer Scoring Form
  const [reviewerFeedback, setReviewerFeedback] = useState("");
  const [reviewerLoading, setReviewerLoading] = useState(false);

  // Load Session on Mount
  useEffect(() => {
    const cachedUser = localStorage.getItem("grant_portal_user");
    if (cachedUser) {
      try {
        setUser(JSON.parse(cachedUser));
      } catch (e) {
        localStorage.removeItem("grant_portal_user");
      }
    }
  }, []);

  // Fetch data when user is logged in
  useEffect(() => {
    if (user) {
      fetchGrants();
      fetchApplications();
    }
  }, [user]);

  const fetchGrants = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/grants");
      if (!res.ok) throw new Error("Failed to load grants list.");
      const data = await res.json();
      setGrants(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchApplications = async () => {
    if (!user) return;
    try {
      const res = await fetch("/api/applications", {
        headers: { Authorization: user.id }
      });
      if (!res.ok) throw new Error("Failed to load applications.");
      const data = await res.json();
      setApplications(data);
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleLoginSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
    localStorage.setItem("grant_portal_user", JSON.stringify(loggedInUser));
    setError(null);
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem("grant_portal_user");
    setSelectedGrant(null);
    setSelectedApplication(null);
    setActiveTab("grants");
    setAnswers({});
  };

  // Pre-fill answers when starting or resume drafting an application
  const handleStartApplication = (grant: Grant) => {
    setSelectedGrant(grant);
    const existing = applications.find(app => app.grantId === grant.id && app.applicantId === user?.id);
    
    const initialAnswers: Record<string, string> = {};
    grant.questions.forEach(q => {
      const savedAns = existing?.answers.find(a => a.questionId === q.id)?.answer || "";
      initialAnswers[q.id] = savedAns;
    });
    setAnswers(initialAnswers);
  };

  // Submit Answer Update
  const handleSaveApplication = async (isSubmit: boolean) => {
    if (!user || !selectedGrant) return;
    
    // Validation
    if (isSubmit) {
      let missingFields = false;
      selectedGrant.questions.forEach(q => {
        if (q.required && !answers[q.id]?.trim()) {
          missingFields = true;
        }
      });
      if (missingFields) {
        alert("Please answer all required questions before submitting.");
        return;
      }
    }

    if (isSubmit) setSubmittingApp(true);
    else setSavingDraft(true);

    try {
      const formattedAnswers: ApplicationAnswer[] = Object.entries(answers).map(([questionId, answer]) => ({
        questionId,
        answer: String(answer)
      }));

      const res = await fetch("/api/applications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: user.id
        },
        body: JSON.stringify({
          grantId: selectedGrant.id,
          answers: formattedAnswers,
          status: isSubmit ? "submitted" : "draft"
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to process application.");

      // Re-fetch application history
      await fetchApplications();
      
      if (isSubmit) {
        alert(`Application for "${selectedGrant.title}" submitted successfully!`);
        setSelectedGrant(null);
        setActiveTab("my-applications");
      } else {
        alert("Draft saved successfully.");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setSavingDraft(false);
      setSubmittingApp(false);
    }
  };

  // Run AI critique
  const handleTriggerAiReview = async (appId: string) => {
    if (!user) return;
    setAiLoading(true);
    try {
      const res = await fetch(`/api/applications/${appId}/ai-review`, {
        method: "POST",
        headers: { Authorization: user.id }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to compute review.");
      
      // Update state for selected application and application list
      if (selectedApplication?.id === appId) {
        setSelectedApplication(prev => prev ? { ...prev, aiReview: data } : null);
      }
      setApplications(prev => prev.map(a => a.id === appId ? { ...a, aiReview: data } : a));
      alert("Gemini AI Review generated successfully!");
    } catch (err: any) {
      alert("AI Review failed: " + err.message);
    } finally {
      setAiLoading(false);
    }
  };

  // Update Reviewer feedback / decision
  const handleReviewDecision = async (appId: string, status: "approved" | "rejected") => {
    if (!user || user.role !== "reviewer") return;
    setReviewerLoading(true);
    try {
      const res = await fetch(`/api/applications/${appId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: user.id
        },
        body: JSON.stringify({
          status,
          reviewerFeedback
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit evaluation.");

      setSelectedApplication(data);
      setApplications(prev => prev.map(a => a.id === appId ? data : a));
      alert(`Application has been successfully marked as ${status}.`);
    } catch (err: any) {
      alert("Review action failed: " + err.message);
    } finally {
      setReviewerLoading(false);
    }
  };

  // Create new grant
  const handleCreateGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || user.role !== "reviewer") return;

    if (!newGrantTitle || !newGrantDesc || !newGrantSponsor || !newGrantBudget || !newGrantDeadline) {
      alert("Please fill in all grant fields.");
      return;
    }

    try {
      const eligibilityList = newGrantEligibility.split(",").map(s => s.trim()).filter(Boolean);
      const res = await fetch("/api/grants", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: user.id
        },
        body: JSON.stringify({
          title: newGrantTitle,
          description: newGrantDesc,
          sponsor: newGrantSponsor,
          category: newGrantCategory,
          budget: Number(newGrantBudget),
          deadline: newGrantDeadline,
          eligibility: eligibilityList,
          questions: customQuestions
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create grant program.");

      alert(`Successfully launched grant: "${data.title}"`);
      
      // Reset form
      setNewGrantTitle("");
      setNewGrantDesc("");
      setNewGrantSponsor("");
      setNewGrantEligibility("");
      setCustomQuestions([
        { label: "Briefly explain how your team will implement this project", type: "long", required: true },
        { label: "Provide a detailed itemized cost breakdown", type: "long", required: true }
      ]);
      
      await fetchGrants();
      setActiveTab("grants");
    } catch (err: any) {
      alert("Error launching grant: " + err.message);
    }
  };

  const addCustomQuestion = () => {
    setCustomQuestions(prev => [...prev, { label: "", type: "long", required: true }]);
  };

  const removeCustomQuestion = (idx: number) => {
    setCustomQuestions(prev => prev.filter((_, i) => i !== idx));
  };

  const updateCustomQuestion = (idx: number, field: string, value: any) => {
    setCustomQuestions(prev => prev.map((q, i) => i === idx ? { ...q, [field]: value } : q));
  };

  if (!user) {
    return <AuthPage onLoginSuccess={handleLoginSuccess} />;
  }

  // Statistics calculation for Dashboard
  const activeApplications = applications.filter(a => a.status === "submitted");
  const approvedApplications = applications.filter(a => a.status === "approved");
  const totalFundsUnderReview = user.role === "reviewer" 
    ? applications.reduce((sum, app) => {
        const g = grants.find(gr => gr.id === app.grantId);
        return sum + (g?.budget || 0);
      }, 0)
    : applications
        .filter(app => app.applicantId === user.id)
        .reduce((sum, app) => {
          const g = grants.find(gr => gr.id === app.grantId);
          return sum + (g?.budget || 0);
        }, 0);

  return (
    <div id="app-viewport" className="min-h-screen bg-[#F7F6F2] text-[#3C3C3B] font-sans flex flex-col md:flex-row overflow-hidden">
      
      {/* Sidebar Navigation ("Natural Tones" aesthetic: EBE8E0 / borders D9D4CC) */}
      <aside className="w-full md:w-72 bg-[#EBE8E0] border-r border-[#D9D4CC] flex flex-col justify-between p-6 md:p-8 shrink-0">
        <div className="space-y-10">
          <div>
            <div className="flex items-center space-x-2">
              <Award className="w-6 h-6 text-[#4A5D4E]" />
              <h1 className="text-2xl font-serif italic text-[#4A5D4E] tracking-tight">GrantFlow.</h1>
            </div>
            <p className="text-[10px] uppercase tracking-widest text-[#8C8A82] mt-1.5 font-mono">
              {user.role === "reviewer" ? "Expert Review Console" : "Public Research Portal"}
            </p>
          </div>

          <nav className="space-y-5">
            <button
              id="nav-grants-btn"
              onClick={() => {
                setActiveTab("grants");
                setSelectedGrant(null);
                setSelectedApplication(null);
              }}
              className={`w-full text-left group transition duration-150 ${activeTab === "grants" ? "opacity-100" : "opacity-60 hover:opacity-100"}`}
            >
              <div className="flex items-center space-x-2">
                <BookOpen className="w-4 h-4 text-[#4A5D4E]" />
                <p className="text-xs font-semibold uppercase tracking-widest text-[#4A5D4E]">
                  Browse Grant Funds
                </p>
              </div>
              <div className={`h-[1px] w-full mt-1.5 transition-all duration-300 ${activeTab === "grants" ? "bg-[#4A5D4E]" : "bg-[#D9D4CC] group-hover:bg-[#4A5D4E]"}`}></div>
            </button>

            <button
              id="nav-applications-btn"
              onClick={() => {
                setActiveTab("my-applications");
                setSelectedGrant(null);
                setSelectedApplication(null);
              }}
              className={`w-full text-left group transition duration-150 ${activeTab === "my-applications" ? "opacity-100" : "opacity-60 hover:opacity-100"}`}
            >
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-[#4A5D4E]" />
                <p className="text-xs font-semibold uppercase tracking-widest text-[#4A5D4E]">
                  {user.role === "reviewer" ? "Incoming Submissions" : "My Applications"}
                </p>
              </div>
              <div className={`h-[1px] w-full mt-1.5 transition-all duration-300 ${activeTab === "my-applications" ? "bg-[#4A5D4E]" : "bg-[#D9D4CC] group-hover:bg-[#4A5D4E]"}`}></div>
            </button>

            {user.role === "reviewer" && (
              <button
                id="nav-create-btn"
                onClick={() => {
                  setActiveTab("create-grant");
                  setSelectedGrant(null);
                  setSelectedApplication(null);
                }}
                className={`w-full text-left group transition duration-150 ${activeTab === "create-grant" ? "opacity-100" : "opacity-60 hover:opacity-100"}`}
              >
                <div className="flex items-center space-x-2">
                  <PlusCircle className="w-4 h-4 text-[#4A5D4E]" />
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#4A5D4E]">
                    Launch Grant Program
                  </p>
                </div>
                <div className={`h-[1px] w-full mt-1.5 transition-all duration-300 ${activeTab === "create-grant" ? "bg-[#4A5D4E]" : "bg-[#D9D4CC] group-hover:bg-[#4A5D4E]"}`}></div>
              </button>
            )}
          </nav>
        </div>

        {/* Sidebar Footer User Session Info */}
        <div className="space-y-4 pt-6 mt-10 border-t border-[#D9D4CC]">
          <div className="bg-white/55 p-4 rounded-2xl border border-[#D9D4CC]">
            <p className="text-[10px] text-[#8C8A82] mb-1 italic">Logged in as</p>
            <p className="text-sm font-semibold text-[#2D2D2A] truncate flex items-center gap-1.5">
              <UserIcon className="w-3.5 h-3.5 text-[#4A5D4E]" />
              {user.name}
            </p>
            <span className="inline-block mt-1 px-2 py-0.5 bg-[#E5EADF] text-[#4A5D4E] text-[9px] uppercase tracking-wider font-semibold rounded-md">
              {user.role}
            </span>
          </div>

          <button
            id="logout-btn"
            onClick={handleLogout}
            className="w-full py-3 rounded-full border border-[#4A5D4E] text-[#4A5D4E] text-xs font-bold uppercase tracking-widest hover:bg-[#4A5D4E] hover:text-white transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-6 md:p-12 overflow-y-auto max-h-screen">
        
        {/* Dynamic Greeting Header */}
        <header className="flex flex-col md:flex-row md:justify-between md:items-end mb-10 gap-4">
          <div>
            <h2 className="text-3xl md:text-4xl font-serif text-[#2D2D2A] mb-2 tracking-tight">
              Welcome back, {user.name.split(" ")[0]}.
            </h2>
            <p className="text-[#8C8A82] text-sm font-sans">
              You have <span className="text-[#4A5D4E] font-semibold underline underline-offset-4">{activeApplications.length} active application{activeApplications.length === 1 ? "" : "s"}</span> in this funding cycle.
            </p>
          </div>

          {user.role === "applicant" && activeTab !== "grants" && (
            <button
              onClick={() => {
                setActiveTab("grants");
                setSelectedGrant(null);
                setSelectedApplication(null);
              }}
              className="px-6 py-3 bg-[#4A5D4E] text-white rounded-full text-xs font-bold uppercase tracking-widest shadow-lg shadow-[#4A5D4E]/20 hover:bg-[#3D4D40] transition duration-200 cursor-pointer text-center"
            >
              Start New Application
            </button>
          )}
        </header>

        {/* Top Highlight Statistics Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <div className="bg-white p-6 rounded-[28px] shadow-xs border border-[#F0EDE8]">
            <p className="text-[10px] uppercase tracking-widest text-[#8C8A82] mb-3 font-semibold">Total Funds Under Evaluation</p>
            <p className="text-3xl font-serif text-[#2D2D2A]">${totalFundsUnderReview.toLocaleString()}</p>
            <div className="mt-4 h-1.5 w-full bg-[#F7F6F2] rounded-full overflow-hidden">
              <div className="h-full w-[70%] bg-[#4A5D4E] rounded-full"></div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-[28px] shadow-xs border border-[#F0EDE8]">
            <p className="text-[10px] uppercase tracking-widest text-[#8C8A82] mb-3 font-semibold">Submissions History</p>
            <p className="text-3xl font-serif text-[#2D2D2A]">{applications.length}</p>
            <p className="text-[10px] text-[#4A5D4E] mt-2 font-bold flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-[#4A5D4E]"></span>
              {approvedApplications.length} approved successfully
            </p>
          </div>

          <div className="bg-white p-6 rounded-[28px] shadow-xs border border-[#F0EDE8]">
            <p className="text-[10px] uppercase tracking-widest text-[#8C8A82] mb-3 font-semibold">Target Cycle Deadline</p>
            <p className="text-3xl font-serif text-[#2D2D2A]">Dec 15</p>
            <p className="text-[10px] text-[#A67C52] mt-2 font-bold italic underline">
              Environmental Revival Fund
            </p>
          </div>
        </section>

        {/* -------------------------------------------------------------------------
            TAB 1: BROWSE GRANT FUNDS
            ------------------------------------------------------------------------- */}
        {activeTab === "grants" && !selectedGrant && (
          <div id="grants-list-view" className="space-y-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-serif italic text-[#4A5D4E] tracking-tight">Available Grants & Foundation Funds</h3>
              <button 
                onClick={fetchGrants}
                className="p-1.5 hover:bg-[#EBE8E0] rounded-full text-slate-500 transition"
                title="Refresh grants list"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {loading ? (
              <div className="flex justify-center py-20">
                <div className="w-8 h-8 border-4 border-[#4A5D4E]/20 border-t-[#4A5D4E] rounded-full animate-spin" />
              </div>
            ) : grants.length === 0 ? (
              <div className="bg-white p-12 text-center rounded-[28px] border border-[#F0EDE8]">
                <BookOpen className="w-12 h-12 text-[#8C8A82] mx-auto mb-4" />
                <p className="text-[#8C8A82] font-medium font-serif">No active funding sources launched yet.</p>
                {user.role === 'reviewer' && (
                  <button 
                    onClick={() => setActiveTab("create-grant")}
                    className="mt-4 px-5 py-2.5 bg-[#4A5D4E] text-white text-xs font-bold uppercase tracking-widest rounded-full"
                  >
                    Launch First Program
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6">
                {grants.map((grant) => {
                  const userApp = applications.find(a => a.grantId === grant.id && a.applicantId === user?.id);
                  return (
                    <div 
                      key={grant.id} 
                      className="bg-white p-6 md:p-8 rounded-[32px] border border-[#F0EDE8] hover:border-[#D9D4CC] transition-all duration-200 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-6"
                    >
                      <div className="space-y-3 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="px-3 py-1 bg-[#EBE8E0] text-[#4A5D4E] text-[10px] font-bold uppercase tracking-wider rounded-full">
                            {grant.category}
                          </span>
                          <span className="px-3 py-1 bg-amber-50 text-amber-800 text-[10px] font-bold uppercase tracking-wider rounded-full border border-amber-100">
                            Deadline: {grant.deadline}
                          </span>
                        </div>
                        
                        <h4 className="text-xl font-serif text-[#2D2D2A] tracking-tight">{grant.title}</h4>
                        <p className="text-sm text-slate-500 leading-relaxed">{grant.description}</p>
                        
                        <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs text-[#8C8A82]">
                          <span>Sponsor: <strong className="text-slate-700 font-semibold">{grant.sponsor}</strong></span>
                          <span>Budget Cap: <strong className="text-[#4A5D4E] font-semibold">${grant.budget.toLocaleString()}</strong></span>
                        </div>

                        {grant.eligibility.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1.5 items-center">
                            <span className="text-[11px] text-[#8C8A82] italic mr-1">Eligible:</span>
                            {grant.eligibility.map((el, i) => (
                              <span key={i} className="text-[10px] px-2 py-0.5 bg-[#F7F6F2] text-[#8C8A82] border border-[#EBE8E0] rounded-md font-sans">
                                {el}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="shrink-0 w-full md:w-auto text-right">
                        {user.role === "applicant" ? (
                          userApp?.status === "submitted" ? (
                            <div className="flex flex-col items-end">
                              <span className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-50 text-emerald-800 rounded-full text-xs font-bold uppercase tracking-wider border border-emerald-100">
                                <CheckCircle className="w-4 h-4" /> Submitted
                              </span>
                              <button 
                                onClick={() => {
                                  setSelectedApplication(userApp);
                                  setActiveTab("my-applications");
                                }}
                                className="text-xs text-[#4A5D4E] hover:underline mt-2 font-medium"
                              >
                                View full submission
                              </button>
                            </div>
                          ) : (
                            <button
                              id={`apply-btn-${grant.id}`}
                              onClick={() => handleStartApplication(grant)}
                              className="w-full md:w-auto px-6 py-3.5 bg-[#4A5D4E] hover:bg-[#3D4D40] text-white rounded-full text-xs font-bold uppercase tracking-widest shadow-md transition duration-200 flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <span>{userApp?.status === "draft" ? "Continue Drafting" : "Apply for Grant"}</span>
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          )
                        ) : (
                          <span className="text-xs italic text-[#8C8A82] block bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                            Active Program ({grant.questions.length} questions)
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* -------------------------------------------------------------------------
            TAB 1B: FILLING OUT APPLICATION FORM
            ------------------------------------------------------------------------- */}
        {activeTab === "grants" && selectedGrant && (
          <div id="grant-apply-form-view" className="bg-white p-6 md:p-10 rounded-[32px] border border-[#F0EDE8] shadow-sm max-w-4xl mx-auto">
            <button
              onClick={() => setSelectedGrant(null)}
              className="text-xs font-semibold text-[#8C8A82] hover:text-[#4A5D4E] mb-6 inline-flex items-center gap-1 transition"
            >
              ← Back to available programs
            </button>

            <div className="border-b border-[#F7F6F2] pb-6 mb-8">
              <span className="text-[10px] uppercase tracking-widest text-[#4A5D4E] font-bold">{selectedGrant.category} Funding</span>
              <h3 className="text-2xl font-serif text-[#2D2D2A] mt-1 mb-2">{selectedGrant.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed mb-4">{selectedGrant.description}</p>
              
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pt-4 border-t border-[#F7F6F2] text-xs">
                <div>
                  <span className="text-[#8C8A82] block">Funding Entity</span>
                  <span className="font-semibold text-slate-800">{selectedGrant.sponsor}</span>
                </div>
                <div>
                  <span className="text-[#8C8A82] block">Maximum Grant Value</span>
                  <span className="font-semibold text-[#4A5D4E]">${selectedGrant.budget.toLocaleString()} USD</span>
                </div>
                <div>
                  <span className="text-[#8C8A82] block">Submission Window</span>
                  <span className="font-semibold text-amber-800">{selectedGrant.deadline}</span>
                </div>
              </div>
            </div>

            {/* Form Questions */}
            <form onSubmit={(e) => { e.preventDefault(); handleSaveApplication(true); }} className="space-y-6">
              {selectedGrant.questions.map((q) => (
                <div key={q.id} className="space-y-2">
                  <label className="block text-sm font-semibold text-[#3C3C3B] leading-snug">
                    {q.label} {q.required && <span className="text-red-500">*</span>}
                  </label>
                  
                  {q.type === "long" ? (
                    <textarea
                      id={`question-input-${q.id}`}
                      required={q.required}
                      rows={5}
                      value={answers[q.id] || ""}
                      onChange={(e) => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder={q.placeholder || "Enter comprehensive project detail..."}
                      className="w-full px-4 py-3 border border-[#D9D4CC] bg-[#F7F6F2]/30 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A5D4E]/20 focus:border-[#4A5D4E] transition duration-150"
                    />
                  ) : q.type === "number" ? (
                    <input
                      type="number"
                      id={`question-input-${q.id}`}
                      required={q.required}
                      value={answers[q.id] || ""}
                      onChange={(e) => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder={q.placeholder || "e.g. 5000"}
                      className="w-full max-w-xs px-4 py-3 border border-[#D9D4CC] bg-[#F7F6F2]/30 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A5D4E]/20 focus:border-[#4A5D4E] transition duration-150"
                    />
                  ) : (
                    <input
                      type="text"
                      id={`question-input-${q.id}`}
                      required={q.required}
                      value={answers[q.id] || ""}
                      onChange={(e) => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder={q.placeholder || "Provide a concise answer..."}
                      className="w-full px-4 py-3 border border-[#D9D4CC] bg-[#F7F6F2]/30 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A5D4E]/20 focus:border-[#4A5D4E] transition duration-150"
                    />
                  )}
                </div>
              ))}

              {/* Instant AI Evaluation Preview for Applicant */}
              <div className="bg-[#EBE8E0]/40 p-5 rounded-2xl border border-[#D9D4CC] space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-2">
                    <Sparkles className="w-5 h-5 text-[#4A5D4E]" />
                    <h5 className="font-serif font-bold text-sm text-[#4A5D4E]">Pre-submission Gemini AI Audit</h5>
                  </div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                    Real-time Analysis
                  </span>
                </div>
                
                <p className="text-xs text-slate-500 leading-relaxed">
                  You can trigger Gemini AI at any time to audit your answers, score feasibility, and detect potential improvement areas before final submission to the foundation.
                </p>

                {/* Local trigger button */}
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      // We must have a draft saved first in order to run review, let's do both!
                      setAiLoading(true);
                      try {
                        const formattedAnswers: ApplicationAnswer[] = Object.entries(answers).map(([questionId, answer]) => ({
                          questionId,
                          answer: String(answer)
                        }));
                        // 1. Save Draft
                        const saveRes = await fetch("/api/applications", {
                          method: "POST",
                          headers: { "Content-Type": "application/json", Authorization: user.id },
                          body: JSON.stringify({ grantId: selectedGrant.id, answers: formattedAnswers, status: "draft" })
                        });
                        const savedApp = await saveRes.json();
                        
                        // 2. Trigger AI Review
                        const reviewRes = await fetch(`/api/applications/${savedApp.id}/ai-review`, {
                          method: "POST",
                          headers: { Authorization: user.id }
                        });
                        const aiReviewData = await reviewRes.json();
                        
                        // Refresh app list
                        await fetchApplications();
                        alert(`Gemini evaluated! Pre-submission Score: ${aiReviewData.overallScore}/100`);
                        
                        // Show review summary in alerts/UI by picking that app
                        setSelectedApplication(savedApp);
                        setActiveTab("my-applications");
                      } catch (err: any) {
                        alert("AI Pre-audit failed: " + err.message);
                      } finally {
                        setAiLoading(false);
                      }
                    }}
                    disabled={aiLoading}
                    className="px-4 py-2 bg-[#4A5D4E]/10 hover:bg-[#4A5D4E]/20 text-[#4A5D4E] rounded-xl text-xs font-semibold tracking-wider transition duration-150 cursor-pointer disabled:opacity-50"
                  >
                    {aiLoading ? "Gemini is auditing answers..." : "Run Gemini AI Audit Review"}
                  </button>
                </div>
              </div>

              {/* Form CTA Actions */}
              <div className="flex flex-col md:flex-row justify-end gap-3 pt-6 border-t border-[#F7F6F2]">
                <button
                  type="button"
                  id="draft-save-btn"
                  onClick={() => handleSaveApplication(false)}
                  disabled={savingDraft || submittingApp}
                  className="px-6 py-3 border border-[#4A5D4E] text-[#4A5D4E] rounded-full text-xs font-bold uppercase tracking-widest hover:bg-[#EBE8E0]/40 transition duration-150 cursor-pointer disabled:opacity-50 text-center"
                >
                  {savingDraft ? "Saving..." : "Save Draft"}
                </button>

                <button
                  type="submit"
                  id="final-submit-btn"
                  disabled={savingDraft || submittingApp}
                  className="px-8 py-3 bg-[#4A5D4E] hover:bg-[#3D4D40] text-white rounded-full text-xs font-bold uppercase tracking-widest shadow-md transition duration-150 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submittingApp ? "Submitting..." : "Submit Proposal Package"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* -------------------------------------------------------------------------
            TAB 2: SUBMISSIONS LISTING
            ------------------------------------------------------------------------- */}
        {activeTab === "my-applications" && !selectedApplication && (
          <div id="applications-list-view" className="space-y-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-serif italic text-[#4A5D4E] tracking-tight">
                {user.role === "reviewer" ? "All Submitted Foundations Proposals" : "Your Drafts & Submitted Proposals"}
              </h3>
              <button 
                onClick={fetchApplications}
                className="p-1.5 hover:bg-[#EBE8E0] rounded-full text-slate-500 transition"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {applications.length === 0 ? (
              <div className="bg-white p-12 text-center rounded-[28px] border border-[#F0EDE8]">
                <FileText className="w-12 h-12 text-[#8C8A82] mx-auto mb-4" />
                <p className="text-[#8C8A82] font-medium font-serif">No applications found.</p>
                {user.role === 'applicant' && (
                  <button 
                    onClick={() => setActiveTab("grants")}
                    className="mt-4 px-5 py-2.5 bg-[#4A5D4E] text-white text-xs font-bold uppercase tracking-widest rounded-full"
                  >
                    View Active Grants
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {applications.map((app) => {
                  const grantObj = grants.find(g => g.id === app.grantId);
                  
                  return (
                    <div 
                      key={app.id}
                      onClick={() => {
                        setSelectedApplication(app);
                        setReviewerFeedback(app.reviewerFeedback || "");
                      }}
                      className="bg-white p-6 rounded-[28px] border border-[#F0EDE8] hover:border-[#D9D4CC] transition-all duration-200 cursor-pointer flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                    >
                      <div className="space-y-2 max-w-xl">
                        <div className="flex items-center gap-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                            app.status === "approved" ? "bg-[#E8F2E9] text-[#4A5D4E] border border-[#D2E7D4]" :
                            app.status === "rejected" ? "bg-rose-50 text-rose-800 border border-rose-100" :
                            app.status === "submitted" ? "bg-[#FDF8E4] text-[#8B7E45] border border-[#F6ECC0]" :
                            "bg-slate-100 text-slate-600 border border-slate-200"
                          }`}>
                            {app.status}
                          </span>
                          
                          {app.aiReview && (
                            <span className="px-2 py-0.5 bg-[#4A5D4E]/10 text-[#4A5D4E] rounded text-[9px] font-bold font-mono">
                              AI Scored: {app.aiReview.overallScore}
                            </span>
                          )}
                        </div>

                        <h4 className="font-serif text-lg text-slate-800 font-semibold">{grantObj?.title || "Unknown Grant Pool"}</h4>
                        <p className="text-xs text-slate-500">Applicant: <strong>{app.applicantName}</strong></p>
                        
                        {app.submittedAt && (
                          <span className="text-[10px] text-[#8C8A82] font-mono block">
                            Submitted: {new Date(app.submittedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold text-slate-800">${grantObj?.budget.toLocaleString() || "0"}</p>
                        <span className="text-xs text-[#4A5D4E] hover:underline font-medium block mt-1">
                          View details & evaluate →
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* -------------------------------------------------------------------------
            TAB 2B: SPECIFIC APPLICATION DETAIL / AI REVIEW SCORECARD
            ------------------------------------------------------------------------- */}
        {activeTab === "my-applications" && selectedApplication && (
          <div id="application-details-view" className="space-y-8 max-w-5xl mx-auto">
            <button
              onClick={() => setSelectedApplication(null)}
              className="text-xs font-semibold text-[#8C8A82] hover:text-[#4A5D4E] inline-flex items-center gap-1 transition"
            >
              ← Back to application list
            </button>

            {(() => {
              const grantItem = grants.find(g => g.id === selectedApplication.grantId);
              return (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  
                  {/* Left columns: Application Responses */}
                  <div className="lg:col-span-2 bg-white p-6 md:p-10 rounded-[32px] border border-[#F0EDE8] shadow-xs space-y-6">
                    <div className="border-b border-[#F7F6F2] pb-6">
                      <div className="flex justify-between items-start mb-2">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          selectedApplication.status === "approved" ? "bg-[#E8F2E9] text-[#4A5D4E]" :
                          selectedApplication.status === "rejected" ? "bg-rose-50 text-rose-800" :
                          selectedApplication.status === "submitted" ? "bg-[#FDF8E4] text-[#8B7E45]" :
                          "bg-slate-100 text-slate-600"
                        }`}>
                          {selectedApplication.status}
                        </span>

                        <span className="text-xs text-slate-400 font-mono">Ref: #{selectedApplication.id}</span>
                      </div>

                      <h3 className="text-2xl font-serif text-[#2D2D2A]">{grantItem?.title || "Grant Program"}</h3>
                      <p className="text-xs text-slate-500 mt-2">
                        Submitted by: <strong className="text-slate-800">{selectedApplication.applicantName}</strong> ({selectedApplication.applicantId === user.id ? "You" : "Applicant Account"})
                      </p>
                    </div>

                    {/* Answers checklist */}
                    <div className="space-y-6">
                      {grantItem?.questions.map((q) => {
                        const answer = selectedApplication.answers.find(ans => ans.questionId === q.id)?.answer || "(No response provided)";
                        return (
                          <div key={q.id} className="bg-[#F7F6F2]/40 p-5 rounded-2xl border border-[#F0EDE8] space-y-2">
                            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Question</span>
                            <h5 className="font-sans font-bold text-sm text-[#2D2D2A]">{q.label}</h5>
                            <div className="h-[1px] bg-slate-200/50 my-2"></div>
                            <span className="text-xs font-semibold text-[#4A5D4E] uppercase tracking-wider block">Response</span>
                            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{answer}</p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Reviewer score / feedback panel */}
                    {user.role === "reviewer" && selectedApplication.status === "submitted" && (
                      <div className="bg-amber-50/40 p-6 rounded-[24px] border border-amber-200/60 space-y-4 pt-6">
                        <h4 className="font-serif text-base text-amber-900 font-bold flex items-center gap-1.5">
                          <Shield className="w-5 h-5 text-amber-700" />
                          Official Evaluation Panel
                        </h4>
                        
                        <div className="space-y-2">
                          <label className="block text-xs font-bold text-amber-800 uppercase tracking-wider">
                            Private Reviewer Evaluation Comments
                          </label>
                          <textarea
                            value={reviewerFeedback}
                            onChange={(e) => setReviewerFeedback(e.target.value)}
                            rows={4}
                            placeholder="State rationale behind scores, feasibility checks, milestones clarifications..."
                            className="w-full px-4 py-3 bg-white border border-amber-200 rounded-xl text-sm text-slate-800 focus:ring-2 focus:ring-[#4A5D4E]/20 focus:outline-none"
                          />
                        </div>

                        <div className="flex gap-3 pt-2">
                          <button
                            id="approve-application-btn"
                            disabled={reviewerLoading}
                            onClick={() => handleReviewDecision(selectedApplication.id, "approved")}
                            className="flex-1 bg-[#4A5D4E] hover:bg-[#3D4D40] text-white py-2.5 px-4 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm cursor-pointer transition"
                          >
                            Approve Grant Fund
                          </button>
                          <button
                            id="reject-application-btn"
                            disabled={reviewerLoading}
                            onClick={() => handleReviewDecision(selectedApplication.id, "rejected")}
                            className="flex-1 bg-white border border-rose-300 hover:bg-rose-50 text-rose-800 py-2.5 px-4 rounded-full text-xs font-bold uppercase tracking-wider cursor-pointer transition"
                          >
                            Decline Proposal
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Display existing reviewer feedback */}
                    {selectedApplication.reviewerFeedback && (
                      <div className="bg-[#EBE8E0]/40 p-6 rounded-2xl border border-[#D9D4CC] space-y-2">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Official Reviewer Comments</span>
                        <p className="text-sm text-slate-700 italic leading-relaxed">
                          "{selectedApplication.reviewerFeedback}"
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Right Column: AI Critique Scorecard Powered by Gemini */}
                  <div className="space-y-6">
                    <div className="bg-slate-900 text-white p-6 md:p-8 rounded-[32px] shadow-lg relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/40 z-0" />
                      
                      <div className="relative z-10 space-y-6">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <Sparkles className="w-5 h-5 text-emerald-400 animate-pulse" />
                            <h4 className="font-serif italic text-lg text-emerald-400">Gemini AI Audit</h4>
                          </div>
                          
                          {selectedApplication.aiReview && (
                            <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold rounded">
                              Score: {selectedApplication.aiReview.overallScore}/100
                            </span>
                          )}
                        </div>

                        {selectedApplication.aiReview ? (
                          <div className="space-y-5 text-xs text-slate-300">
                            
                            {/* Score Circle Progress Indicator */}
                            <div className="flex justify-center py-2">
                              <div className="relative flex items-center justify-center w-28 h-28 rounded-full border-4 border-emerald-500/10 bg-slate-950/40">
                                <div className="text-center">
                                  <span className="block text-3xl font-serif text-white font-bold">
                                    {selectedApplication.aiReview.overallScore}
                                  </span>
                                  <span className="text-[9px] uppercase tracking-wider text-emerald-400">
                                    Overall Viability
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="space-y-3">
                              <h5 className="font-sans font-semibold text-slate-100 uppercase tracking-widest text-[10px]">Identified Strengths</h5>
                              <ul className="space-y-1.5 pl-4 list-disc text-slate-300 leading-relaxed">
                                {selectedApplication.aiReview.strengths.map((s, i) => (
                                  <li key={i}>{s}</li>
                                ))}
                              </ul>
                            </div>

                            <div className="space-y-3">
                              <h5 className="font-sans font-semibold text-slate-100 uppercase tracking-widest text-[10px]">Areas of Improvement</h5>
                              <ul className="space-y-1.5 pl-4 list-disc text-slate-300 leading-relaxed">
                                {selectedApplication.aiReview.improvements.map((imp, i) => (
                                  <li key={i}>{imp}</li>
                                ))}
                              </ul>
                            </div>

                            <div className="pt-3 border-t border-white/10">
                              <h5 className="font-sans font-semibold text-slate-100 uppercase tracking-widest text-[10px] mb-1">Expert Recommendation Advice</h5>
                              <p className="italic text-slate-400 leading-relaxed">
                                "{selectedApplication.aiReview.recommendation}"
                              </p>
                            </div>

                            <button
                              onClick={() => handleTriggerAiReview(selectedApplication.id)}
                              disabled={aiLoading}
                              className="w-full mt-4 py-2.5 bg-white/10 hover:bg-white/15 text-white rounded-full text-xs font-semibold tracking-wider border border-white/20 transition duration-150 flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? "animate-spin" : ""}`} />
                              Re-evaluate Proposal
                            </button>
                          </div>
                        ) : (
                          <div className="text-center py-10 space-y-4">
                            <Sparkles className="w-12 h-12 text-slate-500 mx-auto" />
                            <p className="text-sm text-slate-400 leading-relaxed">
                              This proposal has not been evaluated by Gemini AI yet. Generate an instant audit scorecard to assess the viability and clarity of responses.
                            </p>
                            
                            <button
                              id="run-ai-review-btn"
                              onClick={() => handleTriggerAiReview(selectedApplication.id)}
                              disabled={aiLoading}
                              className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-sans font-bold text-xs uppercase tracking-widest rounded-full shadow-lg shadow-emerald-500/10 cursor-pointer transition duration-150 flex items-center justify-center gap-1.5"
                            >
                              {aiLoading ? (
                                <>
                                  <div className="w-3.5 h-3.5 border-2 border-slate-950/20 border-t-slate-950 rounded-full animate-spin" />
                                  <span>Evaluating Proposal...</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="w-4 h-4" />
                                  <span>Generate AI Review</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* General instructions card */}
                    <div className="bg-white p-6 rounded-3xl border border-[#F0EDE8] space-y-3">
                      <h5 className="font-serif font-bold text-[#4A5D4E] text-sm">Evaluation Criteria</h5>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Evaluations prioritize alignment with sponsors' core visions, ecological or structural feasibility, clarity in timeline milestones, and transparency in budget calculations.
                      </p>
                    </div>
                  </div>

                </div>
              );
            })()}
          </div>
        )}

        {/* -------------------------------------------------------------------------
            TAB 3: CREATE NEW GRANT PROGRAM
            ------------------------------------------------------------------------- */}
        {activeTab === "create-grant" && user.role === "reviewer" && (
          <div id="create-grant-view" className="bg-white p-6 md:p-10 rounded-[32px] border border-[#F0EDE8] shadow-xs max-w-4xl mx-auto">
            <div className="border-b border-[#F7F6F2] pb-6 mb-8">
              <h3 className="text-2xl font-serif text-[#2D2D2A]">Launch New Grant Program</h3>
              <p className="text-sm text-slate-500 mt-1">
                Define the title, sponsor details, total budget ceiling, categories, eligibilities, and custom application questions for this funding program.
              </p>
            </div>

            <form onSubmit={handleCreateGrant} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans">
                    Grant Program Name
                  </label>
                  <input
                    type="text"
                    id="grant-title-input"
                    value={newGrantTitle}
                    onChange={(e) => setNewGrantTitle(e.target.value)}
                    placeholder="e.g. Clean Energy Grid Expansion Initiative"
                    className="w-full px-4 py-2.5 border border-[#D9D4CC] bg-[#F7F6F2]/30 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A5D4E]/20"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans">
                    Sponsor Entity Name
                  </label>
                  <input
                    type="text"
                    id="grant-sponsor-input"
                    value={newGrantSponsor}
                    onChange={(e) => setNewGrantSponsor(e.target.value)}
                    placeholder="e.g. EarthRenew Trust foundation"
                    className="w-full px-4 py-2.5 border border-[#D9D4CC] bg-[#F7F6F2]/30 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A5D4E]/20"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans">
                  Comprehensive Description & Objective
                </label>
                <textarea
                  id="grant-description-input"
                  value={newGrantDesc}
                  onChange={(e) => setNewGrantDesc(e.target.value)}
                  rows={4}
                  placeholder="State the primary funding objectives, expected outcomes, key impact domains..."
                  className="w-full px-4 py-2.5 border border-[#D9D4CC] bg-[#F7F6F2]/30 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A5D4E]/20"
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans">
                    Core Category
                  </label>
                  <select
                    id="grant-category-input"
                    value={newGrantCategory}
                    onChange={(e) => setNewGrantCategory(e.target.value)}
                    className="w-full px-4 py-2.5 border border-[#D9D4CC] bg-[#F7F6F2]/30 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A5D4E]/20"
                  >
                    <option value="Environment">Environment & Ecology</option>
                    <option value="Technology">Technology & Open Source</option>
                    <option value="Arts & Culture">Arts & Culture</option>
                    <option value="Health">Health & Medicine</option>
                    <option value="Community Support">Community Support</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans">
                    Total Funding Ceiling ($)
                  </label>
                  <input
                    type="number"
                    id="grant-budget-input"
                    value={newGrantBudget}
                    onChange={(e) => setNewGrantBudget(e.target.value)}
                    placeholder="e.g. 50000"
                    className="w-full px-4 py-2.5 border border-[#D9D4CC] bg-[#F7F6F2]/30 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A5D4E]/20"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans">
                    Submission Deadline
                  </label>
                  <input
                    type="date"
                    id="grant-deadline-input"
                    value={newGrantDeadline}
                    onChange={(e) => setNewGrantDeadline(e.target.value)}
                    className="w-full px-4 py-2.5 border border-[#D9D4CC] bg-[#F7F6F2]/30 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A5D4E]/20"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans flex justify-between">
                  <span>Candidate Eligibility</span>
                  <span className="text-[10px] text-slate-400 font-sans italic">Comma separated list</span>
                </label>
                <input
                  type="text"
                  id="grant-eligibility-input"
                  value={newGrantEligibility}
                  onChange={(e) => setNewGrantEligibility(e.target.value)}
                  placeholder="e.g. Independent researchers, Local NGOs, Academic teams, Community collectives"
                  className="w-full px-4 py-2.5 border border-[#D9D4CC] bg-[#F7F6F2]/30 rounded-xl text-sm focus:outline-none"
                />
              </div>

              {/* Dynamic Application Question Customizer */}
              <div className="space-y-4 pt-4 border-t border-[#F7F6F2]">
                <div className="flex justify-between items-center">
                  <h4 className="font-serif text-slate-800 text-sm font-semibold">Custom Form Questions ({customQuestions.length})</h4>
                  <button
                    type="button"
                    onClick={addCustomQuestion}
                    className="px-3 py-1.5 border border-[#4A5D4E] text-[#4A5D4E] hover:bg-[#EBE8E0]/40 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Question
                  </button>
                </div>

                <div className="space-y-4">
                  {customQuestions.map((q, idx) => (
                    <div key={idx} className="bg-[#F7F6F2]/60 p-4 rounded-xl border border-[#D9D4CC] flex flex-col md:flex-row gap-4 items-end">
                      <div className="flex-1 space-y-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase">Question Label</label>
                        <input
                          type="text"
                          required
                          value={q.label}
                          onChange={(e) => updateCustomQuestion(idx, "label", e.target.value)}
                          placeholder="e.g. Please provide a detailed timeline of your field execution plan"
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-xs focus:outline-none"
                        />
                      </div>

                      <div className="w-full md:w-36 space-y-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase">Input Format</label>
                        <select
                          value={q.type}
                          onChange={(e) => updateCustomQuestion(idx, "type", e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-xs focus:outline-none"
                        >
                          <option value="short">Short text line</option>
                          <option value="long">Long text paragraph</option>
                          <option value="number">Numeric amount</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeCustomQuestion(idx)}
                        disabled={customQuestions.length <= 1}
                        className="p-2 bg-white text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 rounded-lg disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end pt-6 border-t border-[#F7F6F2]">
                <button
                  type="submit"
                  id="grant-create-submit-btn"
                  className="px-8 py-3 bg-[#4A5D4E] hover:bg-[#3D4D40] text-white rounded-full text-xs font-bold uppercase tracking-widest shadow-md transition duration-200 cursor-pointer"
                >
                  Publish Funding Program
                </button>
              </div>
            </form>
          </div>
        )}

      </main>
    </div>
  );
}
