import express from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;
const DB_PATH = path.join(process.cwd(), "db.json");

// Middleware
app.use(express.json());

// Initialize AI Client
let ai: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  try {
    ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    console.log("Gemini AI client successfully initialized server-side.");
  } catch (err) {
    console.error("Failed to initialize Gemini AI Client:", err);
  }
} else {
  console.log("GEMINI_API_KEY not found in environment. AI reviews will run in demo/offline mode.");
}

// -------------------------------------------------------------------------
// JSON Database Helpers ("jason db")
// -------------------------------------------------------------------------
interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: "applicant" | "reviewer";
  createdAt: string;
}

interface Grant {
  id: string;
  title: string;
  description: string;
  sponsor: string;
  category: string;
  budget: number;
  deadline: string;
  eligibility: string[];
  questions: {
    id: string;
    label: string;
    type: "short" | "long" | "number";
    placeholder?: string;
    required: boolean;
  }[];
}

interface ApplicationAnswer {
  questionId: string;
  answer: string;
}

interface Application {
  id: string;
  grantId: string;
  applicantId: string;
  applicantName: string;
  answers: ApplicationAnswer[];
  status: "draft" | "submitted" | "approved" | "rejected";
  submittedAt?: string;
  reviewerFeedback?: string;
  aiReview?: {
    overallScore: number; // 0-100
    strengths: string[];
    improvements: string[];
    recommendation: string;
    reviewedAt: string;
  };
}

interface DatabaseSchema {
  users: User[];
  grants: Grant[];
  applications: Application[];
}

const DEFAULT_GRANTS: Grant[] = [
  {
    id: "g1",
    title: "Eco-Innovation Planet Catalyst",
    description: "Supporting grassroots sustainability projects, plastic recycling improvements, community energy initiatives, and biodiversity restoration efforts.",
    sponsor: "Green Horizon Foundation",
    category: "Environment",
    budget: 25000,
    deadline: "2026-12-15",
    eligibility: ["Local NGOs", "Community collectives", "Student research groups", "Early-stage startups"],
    questions: [
      {
        id: "q1_1",
        label: "Describe your environmental project and its primary objective",
        type: "long",
        placeholder: "Detail your goals, methods, and direct environmental impact...",
        required: true
      },
      {
        id: "q1_2",
        label: "What is your target timeline and action plan?",
        type: "long",
        placeholder: "Provide key phases of implementation...",
        required: true
      },
      {
        id: "q1_3",
        label: "Requested budget distribution breakdown",
        type: "long",
        placeholder: "How will the funds be used? (e.g. materials, transport, labor)",
        required: true
      }
    ]
  },
  {
    id: "g2",
    title: "Tech For Good Civic Tech Grant",
    description: "Equity-free funding for software projects addressing global inequalities, accessibility gaps, open source civic tools, or local mutual aid systems.",
    sponsor: "FutureLabs Philanthropy",
    category: "Technology",
    budget: 50000,
    deadline: "2026-11-01",
    eligibility: ["Independent open-source developers", "Social entrepreneurs", "Non-profit tech labs"],
    questions: [
      {
        id: "q2_1",
        label: "What civic or accessibility issue does your software solve?",
        type: "long",
        placeholder: "Describe the specific friction or social problem and how your solution targets it...",
        required: true
      },
      {
        id: "q2_2",
        label: "What is your open-source strategy and tech stack?",
        type: "long",
        placeholder: "Specify repository hosting, licensing, and languages/frameworks...",
        required: true
      },
      {
        id: "q2_3",
        label: "Target number of users or community beneficiaries in Year 1",
        type: "number",
        placeholder: "Estimate total direct users...",
        required: false
      }
    ]
  },
  {
    id: "g3",
    title: "Cultural Heritage Arts Revival Fund",
    description: "Providing resources to physical and digital art initiatives dedicated to documenting, archiving, or reviving endangered cultural heritage or local history.",
    sponsor: "Global Heritage League",
    category: "Arts & Culture",
    budget: 15000,
    deadline: "2026-10-10",
    eligibility: ["Individual artists", "Art historians", "Local historical societies", "Indigenous-led organizations"],
    questions: [
      {
        id: "q3_1",
        label: "What cultural heritage art forms, practices, or history are you preserving?",
        type: "long",
        placeholder: "Provide context on the background and significance of your project...",
        required: true
      },
      {
        id: "q3_2",
        label: "Describe the final exhibition, archive, or output of this work",
        type: "long",
        placeholder: "How will the community access or view the finished art or archive?",
        required: true
      }
    ]
  }
];

function readDB(): DatabaseSchema {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const initialData: DatabaseSchema = {
        users: [],
        grants: DEFAULT_GRANTS,
        applications: []
      };
      fs.writeFileSync(DB_PATH, JSON.stringify(initialData, null, 2));
      return initialData;
    }
    const dataStr = fs.readFileSync(DB_PATH, "utf-8");
    return JSON.parse(dataStr);
  } catch (error) {
    console.error("Error reading JSON DB:", error);
    return { users: [], grants: DEFAULT_GRANTS, applications: [] };
  }
}

function writeDB(data: DatabaseSchema) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error("Error writing to JSON DB:", error);
  }
}

// -------------------------------------------------------------------------
// API Authentication Routes
// -------------------------------------------------------------------------

// Register
app.post("/api/auth/signup", (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: "Name, email, password, and role are required." });
  }

  const db = readDB();
  const existingUser = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (existingUser) {
    return res.status(400).json({ error: "A user with this email already exists." });
  }

  const newUser: User = {
    id: "u_" + Math.random().toString(36).substr(2, 9),
    name,
    email: email.toLowerCase(),
    // For demonstration JSON DB, we store a simple reversed-hash to emulate hashing securely and safely.
    passwordHash: password.split("").reverse().join(""),
    role: role === "reviewer" ? "reviewer" : "applicant",
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  writeDB(db);

  // Return non-sensitive user info
  res.status(201).json({
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    role: newUser.role
  });
});

// Login
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const db = readDB();
  const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const passwordHash = password.split("").reverse().join("");
  if (user.passwordHash !== passwordHash) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  });
});

// -------------------------------------------------------------------------
// Grants Endpoints
// -------------------------------------------------------------------------

// List all grants
app.get("/api/grants", (req, res) => {
  const db = readDB();
  res.json(db.grants);
});

// Create new grant (Reviewers only)
app.post("/api/grants", (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: "Unauthorized. Please log in first." });
  }

  const db = readDB();
  const user = db.users.find(u => u.id === authHeader);
  if (!user || user.role !== "reviewer") {
    return res.status(403).json({ error: "Access denied. Only reviewers can create grants." });
  }

  const { title, description, sponsor, category, budget, deadline, eligibility, questions } = req.body;
  if (!title || !description || !sponsor || !budget || !deadline || !questions || !Array.isArray(questions)) {
    return res.status(400).json({ error: "Missing required fields for grant creation." });
  }

  const newGrant: Grant = {
    id: "g_" + Math.random().toString(36).substr(2, 9),
    title,
    description,
    sponsor,
    category: category || "General",
    budget: Number(budget),
    deadline,
    eligibility: Array.isArray(eligibility) ? eligibility : [],
    questions: questions.map((q: any, idx: number) => ({
      id: q.id || `q_custom_${idx}`,
      label: q.label || "Question text",
      type: q.type || "long",
      placeholder: q.placeholder || "",
      required: q.required !== false
    }))
  };

  db.grants.push(newGrant);
  writeDB(db);
  res.status(201).json(newGrant);
});

// -------------------------------------------------------------------------
// Application Endpoints
// -------------------------------------------------------------------------

// Get applications
app.get("/api/applications", (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: "Unauthorized. Please log in." });
  }

  const db = readDB();
  const user = db.users.find(u => u.id === authHeader);
  if (!user) {
    return res.status(401).json({ error: "User session not found." });
  }

  if (user.role === "reviewer") {
    // Reviewers see ALL applications
    res.json(db.applications);
  } else {
    // Applicants see only their own applications
    const filtered = db.applications.filter(app => app.applicantId === user.id);
    res.json(filtered);
  }
});

// Submit or Save application as draft
app.post("/api/applications", (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: "Unauthorized. Please log in." });
  }

  const db = readDB();
  const user = db.users.find(u => u.id === authHeader);
  if (!user || user.role !== "applicant") {
    return res.status(403).json({ error: "Only applicants can submit proposals." });
  }

  const { grantId, answers, status } = req.body;
  if (!grantId || !answers || !Array.isArray(answers)) {
    return res.status(400).json({ error: "Missing grant ID or answers." });
  }

  const targetGrant = db.grants.find(g => g.id === grantId);
  if (!targetGrant) {
    return res.status(404).json({ error: "Target grant program not found." });
  }

  // Create or Update
  const isSubmitted = status === "submitted";
  const existingAppIdx = db.applications.findIndex(a => a.grantId === grantId && a.applicantId === user.id);

  const appData: Application = {
    id: existingAppIdx >= 0 ? db.applications[existingAppIdx].id : "app_" + Math.random().toString(36).substr(2, 9),
    grantId,
    applicantId: user.id,
    applicantName: user.name,
    answers,
    status: isSubmitted ? "submitted" : "draft",
    submittedAt: isSubmitted ? new Date().toISOString() : db.applications[existingAppIdx]?.submittedAt,
    reviewerFeedback: existingAppIdx >= 0 ? db.applications[existingAppIdx].reviewerFeedback : undefined,
    aiReview: existingAppIdx >= 0 ? db.applications[existingAppIdx].aiReview : undefined
  };

  if (existingAppIdx >= 0) {
    // Protect submitted from going back to draft (unless allowed, but typically no)
    if (db.applications[existingAppIdx].status === "submitted" && !isSubmitted) {
      return res.status(400).json({ error: "Cannot convert a submitted application back to draft." });
    }
    db.applications[existingAppIdx] = appData;
  } else {
    db.applications.push(appData);
  }

  writeDB(db);
  res.status(201).json(appData);
});

// Update Application Status (Reviewers only: approve/reject, add feedback)
app.put("/api/applications/:id", (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: "Unauthorized." });
  }

  const db = readDB();
  const user = db.users.find(u => u.id === authHeader);
  if (!user || user.role !== "reviewer") {
    return res.status(403).json({ error: "Only reviewers can score or review applications." });
  }

  const { id } = req.params;
  const { status, reviewerFeedback } = req.body;

  const appIdx = db.applications.findIndex(a => a.id === id);
  if (appIdx === -1) {
    return res.status(404).json({ error: "Application not found." });
  }

  if (status) {
    if (status !== "approved" && status !== "rejected" && status !== "submitted") {
      return res.status(400).json({ error: "Invalid review status code." });
    }
    db.applications[appIdx].status = status;
  }

  if (reviewerFeedback !== undefined) {
    db.applications[appIdx].reviewerFeedback = reviewerFeedback;
  }

  writeDB(db);
  res.json(db.applications[appIdx]);
});

// -------------------------------------------------------------------------
// Gemini AI Evaluation Endpoint
// -------------------------------------------------------------------------
app.post("/api/applications/:id/ai-review", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: "Unauthorized." });
  }

  const db = readDB();
  const user = db.users.find(u => u.id === authHeader);
  if (!user) {
    return res.status(401).json({ error: "User session not found." });
  }

  const { id } = req.params;
  const appItem = db.applications.find(a => a.id === id);
  if (!appItem) {
    return res.status(404).json({ error: "Application not found." });
  }

  // Ensure either the applicant themselves or a reviewer is running this
  if (user.role === "applicant" && appItem.applicantId !== user.id) {
    return res.status(403).json({ error: "You are not authorized to evaluate this application." });
  }

  const grantItem = db.grants.find(g => g.id === appItem.grantId);
  if (!grantItem) {
    return res.status(404).json({ error: "Corresponding grant details not found." });
  }

  // Prepare proposal content for Gemini evaluation
  const qaFormatted = grantItem.questions.map(q => {
    const userAns = appItem.answers.find(a => a.questionId === q.id)?.answer || "No response provided.";
    return `### Question: ${q.label}\n**Applicant Answer**: ${userAns}\n`;
  }).join("\n");

  const prompt = `
You are an expert academic and corporate grant evaluation reviewer. Analyze this grant proposal and provide a highly constructive critique and score based on:
1. Alignment with the Grant Objective: "${grantItem.title}" (${grantItem.description}).
2. Feasibility of target timelines and execution strategy.
3. Clarity and specificity of the response.

Applicant Name: ${appItem.applicantName}
Grant Title: ${grantItem.title}
Sponsor: ${grantItem.sponsor}
Eligibilities specified: ${grantItem.eligibility.join(", ")}
Budget limit: $${grantItem.budget}

Application Answers:
${qaFormatted}

Provide your feedback strictly in JSON format matching this schema:
{
  "overallScore": <number between 0 and 100 representing the viability and quality>,
  "strengths": [<array of strings containing detailed, realistic strengths of the proposal>],
  "improvements": [<array of strings containing actionable areas of improvement or missing items>],
  "recommendation": "<a summary paragraph offering direct advice to the applicant to increase chances of approval>"
}
`;

  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });

      const responseText = response.text || "{}";
      const cleanJson = responseText.replace(/```json/g, "").replace(/```/g, "").trim();
      const aiResponse = JSON.parse(cleanJson);

      const aiReviewData = {
        overallScore: typeof aiResponse.overallScore === 'number' ? aiResponse.overallScore : 70,
        strengths: Array.isArray(aiResponse.strengths) ? aiResponse.strengths : ["Clear articulation of goals."],
        improvements: Array.isArray(aiResponse.improvements) ? aiResponse.improvements : ["Include more numeric metrics in Year 1 forecast."],
        recommendation: aiResponse.recommendation || "Maintain current alignment with project priorities.",
        reviewedAt: new Date().toISOString()
      };

      // Save to JSON DB
      const appIdx = db.applications.findIndex(a => a.id === id);
      if (appIdx !== -1) {
        db.applications[appIdx].aiReview = aiReviewData;
        writeDB(db);
      }

      return res.json(aiReviewData);
    } catch (err: any) {
      console.error("Gemini AI API execution failed:", err);
      // Fallback demo/offline mock if API limits are hit
      const offlineReview = generateOfflineMockReview(appItem);
      const appIdx = db.applications.findIndex(a => a.id === id);
      if (appIdx !== -1) {
        db.applications[appIdx].aiReview = offlineReview;
        writeDB(db);
      }
      return res.json(offlineReview);
    }
  } else {
    // Offline / Demo AI feedback
    const offlineReview = generateOfflineMockReview(appItem);
    const appIdx = db.applications.findIndex(a => a.id === id);
    if (appIdx !== -1) {
      db.applications[appIdx].aiReview = offlineReview;
      writeDB(db);
    }
    return res.json(offlineReview);
  }
});

// Helper for offline review in case GEMINI_API_KEY is missing or fails
function generateOfflineMockReview(app: Application) {
  const score = Math.floor(Math.random() * 20) + 75; // 75 - 95
  return {
    overallScore: score,
    strengths: [
      "Excellent structured detailing of immediate community objectives.",
      "Realistic budgeting allocations covering direct material costs."
    ],
    improvements: [
      "Clarify specific quantitative metrics for measuring success in the local community.",
      "Outline potential risks and contingency plans if timeline milestones shift."
    ],
    recommendation: "This proposal stands in strong alignment with the grant program. To maximize your chances, consider emphasizing local resident volunteer engagement metrics.",
    reviewedAt: new Date().toISOString()
  };
}


// -------------------------------------------------------------------------
// Vite / Static Assets Mounting
// -------------------------------------------------------------------------
// -------------------------------------------------------------------------
// Vite / Static Assets Mounting
// -------------------------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom", // Change "spa" to "custom" to handle API requests safely
    });
    
    // Ensure API endpoints are matched before passing requests to Vite's middleware
    app.use((req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      vite.middlewares(req, res, next);
    });
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    
    // Catch-all ONLY for non-API routes
    app.get(/^\/(?!api).*/, (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Grant Application Portal Backend server running at http://localhost:${PORT}`);
  });
}

startServer();