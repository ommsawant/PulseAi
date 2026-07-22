import { useEffect, useState, useCallback } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Brain,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  HelpCircle,
  History,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Smile,
  Star,
  TrendingDown,
  TrendingUp,
  User,
  Users,
  X,
  Zap
} from "lucide-react";

type Tab = "overview" | "questions" | "history" | "userProfile" | "aiContext";

interface Question {
  id: number;
  category: string;
  text: string;
  option1_label: string;
  option1_desc?: string;
  option2_label: string;
  option2_desc?: string;
  option3_label: string;
  option3_desc?: string;
  option4_label: string;
  option4_desc?: string;
  is_active: number;
}

interface EmployeeAnalytics {
  username: string;
  averageScore: number;
  responseCount: number;
  status: "Happy" | "Under Pressure" | "Needs HR Attention";
  lastResponseAt: string;
  lastEngagementAt?: string | null;
}

interface DashboardAnalytics {
  activeQuestion: Question | null;
  totalResponses: number;
  participationRate: number;
  moodDistribution: {
    happy: number;
    underPressure: number;
    needsAttention: number;
  };
  topHappy: EmployeeAnalytics[];
  topUnderPressure: EmployeeAnalytics[];
  topNeedsAttention: EmployeeAnalytics[];
  categoryAverages: Record<string, number>;
}

interface ResponseLog {
  id: number;
  username: string;
  selected_option: number;
  answered_at: string;
  question_text: string;
  category: string;
}

interface EmployeeAiInsight {
  username: string;
  status: EmployeeAnalytics["status"];
  riskLevel: "Low" | "Medium" | "High";
  summary: string;
  keyThemes: string[];
  evidence: string[];
  hrbpGuidance: string;
  conversationQuestions: string[];
  generatedAt: string;
  model: string;
}

const API_BASE = "http://localhost:5000/api";

const CATEGORY_ICONS: Record<string, string> = {
  "Mood & Emotional Well-being": "😊",
  "Manager Interaction": "🤝",
  "Recognition & Appreciation": "⭐",
  "Workload & Stress": "⚡",
  "Career Progression & Motivation": "🚀",
  "Team Dynamics & Collaboration": "👥"
};

function ScoreRing({ score, max = 4 }: { score: number; max?: number }) {
  const pct = score / max;
  const r = 28;
  const circ = 2 * Math.PI * r;
  const color = score >= 3.2 ? "#10b981" : score >= 2.0 ? "#f59e0b" : "#ef4444";
  return (
    <svg width="72" height="72" viewBox="0 0 72 72">
      <circle cx="36" cy="36" r={r} fill="none" stroke="#f1f5f9" strokeWidth="6" />
      <circle
        cx="36" cy="36" r={r} fill="none"
        stroke={color} strokeWidth="6"
        strokeDasharray={circ}
        strokeDashoffset={circ * (1 - pct)}
        strokeLinecap="round"
        transform="rotate(-90 36 36)"
        style={{ transition: "stroke-dashoffset 0.8s ease" }}
      />
      <text x="36" y="36" textAnchor="middle" dominantBaseline="central"
        fill={color} fontSize="13" fontWeight="800">
        {score > 0 ? score.toFixed(1) : "N/A"}
      </text>
    </svg>
  );
}

function SentimentBadge({ status }: { status: EmployeeAnalytics["status"] }) {
  if (status === "Happy") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Thriving
      </span>
    );
  }
  if (status === "Under Pressure") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Under Pressure
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" />
      Needs Attention
    </span>
  );
}

function ScoreBar({ score }: { score: number }) {
  const pct = (score / 4.0) * 100;
  const color = score >= 3.2 ? "bg-emerald-500" : score >= 2.0 ? "bg-amber-500" : "bg-rose-500";
  return (
    <div className="flex items-center gap-2">
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`absolute inset-y-0 left-0 rounded-full transition-all duration-700 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-8 text-right text-xs font-bold text-slate-700">{score > 0 ? score.toFixed(1) : "–"}</span>
    </div>
  );
}

interface EmployeeInsightResponse {
  question: string;
  category: string;
  selectedOption: number;
  selectedLabel: string;
  selectedDescription?: string;
  score: number;
  answeredAt: string;
}

interface EmployeeInsightContext {
  username: string;
  status: EmployeeAnalytics["status"];
  averageScore: number;
  responseCount: number;
  lastResponseAt: string;
  lastEngagementAt?: string | null;
  categoryAverages: Record<string, number>;
  recentResponses: EmployeeInsightResponse[];
}

interface CategoryPeriodScore {
  category: string;
  currentScore: number;
  previousScore: number;
  trend: "improved" | "degraded" | "same" | "insufficient_data";
  currentCount: number;
  previousCount: number;
}

interface WeeklyTrendPoint {
  period: string;
  label: string;
  averageScore: number;
  responseCount: number;
}

interface EmployeeTemporalAnalysis {
  username: string;
  periodComparison: CategoryPeriodScore[];
  lifetimeTrend: WeeklyTrendPoint[];
  overallCurrentScore: number;
  overallPreviousScore: number;
  overallTrend: "improved" | "degraded" | "same" | "insufficient_data";
  hasSufficientHistory: boolean;
}

// ── Trend Arrow Badge ─────────────────────────────────────────────────────
function TrendBadge({ trend }: { trend: CategoryPeriodScore["trend"] }) {
  if (trend === "improved") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
        <TrendingUp size={10} /> Improved
      </span>
    );
  }
  if (trend === "degraded") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
        <TrendingDown size={10} /> Degraded
      </span>
    );
  }
  if (trend === "same") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-extrabold text-slate-600">
        ➖ Stable
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-600">
      ⏳ New Data
    </span>
  );
}

// ── SVG Lifetime Trend Line Chart ─────────────────────────────────────────
function LifetimeTrendChart({ data }: { data: WeeklyTrendPoint[] }) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; point: WeeklyTrendPoint } | null>(null);

  if (data.length < 2) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <span className="text-3xl">📊</span>
        <p className="mt-2 text-xs font-semibold text-slate-400">Not enough history yet</p>
        <p className="text-[10px] text-slate-300 mt-1">Needs responses across at least 2 months</p>
      </div>
    );
  }

  const W = 560;
  const H = 160;
  const PAD = { top: 16, right: 20, bottom: 30, left: 36 };
  const chartW = W - PAD.left - PAD.right;
  const chartH = H - PAD.top - PAD.bottom;

  const minScore = 1;
  const maxScore = 4;

  const xStep = chartW / (data.length - 1);
  const toX = (i: number) => PAD.left + i * xStep;
  const toY = (score: number) =>
    PAD.top + chartH - ((score - minScore) / (maxScore - minScore)) * chartH;

  // Build polyline points
  const points = data.map((d, i) => `${toX(i)},${toY(d.averageScore)}`).join(" ");

  // Build filled area path
  const areaPath = [
    `M ${toX(0)},${toY(data[0].averageScore)}`,
    ...data.slice(1).map((d, i) => `L ${toX(i + 1)},${toY(d.averageScore)}`),
    `L ${toX(data.length - 1)},${PAD.top + chartH}`,
    `L ${toX(0)},${PAD.top + chartH}`,
    "Z"
  ].join(" ");

  // Color zones (horizontal bands)
  const greenY = toY(3.2);
  const amberY = toY(2.0);

  // Y-axis labels
  const yLabels = [1, 2, 3, 4];

  return (
    <div className="relative w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        style={{ display: "block", minWidth: 300, maxWidth: "100%" }}
        onMouseLeave={() => setTooltip(null)}
      >
        {/* Color zone bands */}
        <rect x={PAD.left} y={PAD.top} width={chartW} height={greenY - PAD.top}
          fill="#d1fae5" fillOpacity={0.35} />
        <rect x={PAD.left} y={greenY} width={chartW} height={amberY - greenY}
          fill="#fef3c7" fillOpacity={0.35} />
        <rect x={PAD.left} y={amberY} width={chartW} height={PAD.top + chartH - amberY}
          fill="#fee2e2" fillOpacity={0.35} />

        {/* Grid lines */}
        {yLabels.map((v) => (
          <g key={v}>
            <line
              x1={PAD.left} x2={PAD.left + chartW}
              y1={toY(v)} y2={toY(v)}
              stroke="#e2e8f0" strokeWidth={1} strokeDasharray="4 3"
            />
            <text x={PAD.left - 6} y={toY(v)} textAnchor="end" dominantBaseline="middle"
              fontSize={9} fill="#94a3b8" fontWeight={600}>
              {v}
            </text>
          </g>
        ))}

        {/* Area fill */}
        <path d={areaPath} fill="url(#trendGrad)" opacity={0.5} />
        <defs>
          <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#14b8a6" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#14b8a6" stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* Line */}
        <polyline
          points={points}
          fill="none"
          stroke="#0d9488"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Data points + hover targets */}
        {data.map((d, i) => {
          const cx = toX(i);
          const cy = toY(d.averageScore);
          const dotColor = d.averageScore >= 3.2 ? "#10b981" : d.averageScore >= 2.0 ? "#f59e0b" : "#ef4444";
          return (
            <g key={d.period}>
              <circle cx={cx} cy={cy} r={14} fill="transparent"
                onMouseEnter={() => setTooltip({ x: cx, y: cy, point: d })} />
              <circle cx={cx} cy={cy} r={4} fill={dotColor} stroke="white" strokeWidth={2} />
            </g>
          );
        })}

        {/* X-axis labels — show every other if too many */}
        {data.map((d, i) => {
          const show = data.length <= 8 || i % Math.ceil(data.length / 8) === 0 || i === data.length - 1;
          if (!show) return null;
          return (
            <text key={d.period} x={toX(i)} y={H - 6} textAnchor="middle"
              fontSize={8.5} fill="#94a3b8" fontWeight={600}>
              {d.label}
            </text>
          );
        })}

        {/* Threshold labels */}
        <text x={PAD.left + chartW + 3} y={greenY} fontSize={7.5} fill="#10b981" fontWeight={700} dominantBaseline="middle">3.2</text>
        <text x={PAD.left + chartW + 3} y={amberY} fontSize={7.5} fill="#f59e0b" fontWeight={700} dominantBaseline="middle">2.0</text>
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="pointer-events-none absolute z-10 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xl text-xs"
          style={{
            left: `${(tooltip.x / W) * 100}%`,
            top: `${(tooltip.y / H) * 100}%`,
            transform: "translate(-50%, -130%)"
          }}
        >
          <p className="font-extrabold text-slate-800">{tooltip.point.label}</p>
          <p className="text-slate-500 mt-0.5">
            Score: <span className="font-bold text-teal-700">{tooltip.point.averageScore.toFixed(2)} / 4.0</span>
          </p>
          <p className="text-slate-400 text-[10px]">{tooltip.point.responseCount} response{tooltip.point.responseCount !== 1 ? "s" : ""}</p>
        </div>
      )}
    </div>
  );
}

function EmployeeReportView({
  employee,
  context,
  insight,
  temporal,
  isLoading,
  error,
  onClose,
  onRefresh
}: {
  employee: EmployeeAnalytics;
  context: EmployeeInsightContext | null;
  insight: EmployeeAiInsight | null;
  temporal: EmployeeTemporalAnalysis | null;
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
  onRefresh: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [isMarkingEngagement, setIsMarkingEngagement] = useState(false);

  const handleMarkEngagement = async () => {
    setIsMarkingEngagement(true);
    try {
      // Use API_BASE which points to port 5000
      const res = await fetch(`${API_BASE}/employees/${encodeURIComponent(employee.username)}/engage`, {
        method: "POST"
      });
      if (!res.ok) {
        throw new Error("Failed to mark engagement");
      }
      onRefresh(); // Refresh data to show new timestamp
    } catch (err) {
      console.error(err);
      alert("Could not mark engagement.");
    } finally {
      setIsMarkingEngagement(false);
    }
  };

  const handleCopyQuestions = () => {
    if (!insight) return;
    const text = insight.conversationQuestions
      .map((q, idx) => `${idx + 1}. ${q}`)
      .join("\n");
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const riskClass = insight?.riskLevel === "High"
    ? "bg-rose-100 text-rose-700 border-rose-200"
    : insight?.riskLevel === "Medium"
      ? "bg-amber-100 text-amber-700 border-amber-200"
      : "bg-emerald-100 text-emerald-700 border-emerald-200";

  const initials = employee.username
    .split(".")
    .map((s) => s[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        {/* Navigation Bar Skeleton */}
        <div className="flex items-center justify-between">
          <div className="h-9 w-32 bg-slate-200 rounded-lg"></div>
          <div className="h-9 w-36 bg-slate-200 rounded-lg"></div>
        </div>

        {/* Profile Card Skeleton */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="h-16 w-16 rounded-full bg-slate-200 shrink-0"></div>
            <div className="space-y-2 flex-1">
              <div className="h-6 w-48 bg-slate-200 rounded"></div>
              <div className="h-4 w-32 bg-slate-200 rounded flex gap-2">
                <div className="h-4 w-12 bg-slate-200 rounded"></div>
                <div className="h-4 w-12 bg-slate-200 rounded"></div>
              </div>
            </div>
          </div>
          <div className="h-14 w-full md:w-80 bg-slate-200 rounded-xl"></div>
        </div>

        {/* Two Column Layout Skeleton */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
              <div className="h-5 w-40 bg-slate-200 rounded"></div>
              <div className="space-y-2">
                <div className="h-4 w-full bg-slate-200 rounded"></div>
                <div className="h-4 w-full bg-slate-200 rounded"></div>
                <div className="h-4 w-3/4 bg-slate-200 rounded"></div>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
              <div className="h-5 w-32 bg-slate-200 rounded"></div>
              <div className="h-16 bg-slate-100 rounded-xl"></div>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-6 h-96 shadow-sm space-y-4">
            <div className="h-5 w-48 bg-slate-200 rounded"></div>
            <div className="space-y-2">
              <div className="h-8 w-full bg-slate-100 rounded"></div>
              <div className="h-8 w-full bg-slate-100 rounded"></div>
              <div className="h-8 w-full bg-slate-100 rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-rose-100 bg-white p-8 text-center shadow-lg my-12">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-500">
          <AlertCircle size={28} />
        </div>
        <h3 className="mt-4 text-lg font-bold text-slate-900">Failed to Load Employee Report</h3>
        <p className="mt-2 text-sm text-rose-500 leading-relaxed">{error}</p>
        
        <div className="mt-6 flex justify-center gap-3">
          <button
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-sm transition hover:bg-slate-50 active:scale-95"
            onClick={onClose}
            type="button"
          >
            Back to Dashboard
          </button>
          <button
            className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow transition hover:bg-teal-700 active:scale-95"
            onClick={onRefresh}
            type="button"
          >
            Retry Generation
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Top Navigation / Breadcrumbs ────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-sm transition hover:bg-slate-50 active:scale-95 self-start"
          onClick={onClose}
          type="button"
        >
          <ArrowLeft size={14} />
          <span>Back to Organizational Health</span>
        </button>
        <div className="flex items-center gap-2">
          {insight && (
            <span className="text-[10px] font-semibold text-slate-400">
              Insight Model: {insight.model}
            </span>
          )}
          {context?.lastEngagementAt ? (
            <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
              <CheckCircle2 size={14} />
              Last checked on {new Date(context.lastEngagementAt).toLocaleDateString()}
            </span>
          ) : (
            <button
              className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100/80 active:scale-95 disabled:opacity-50"
              onClick={handleMarkEngagement}
              disabled={isMarkingEngagement}
              type="button"
            >
              <CheckCircle2 size={14} />
              {isMarkingEngagement ? "Marking..." : "Mark 1:1 Complete"}
            </button>
          )}
          <button
            className="rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-100/80 active:scale-95"
            onClick={onRefresh}
            type="button"
          >
            Regenerate AI Report
          </button>
        </div>
      </div>

      {/* ── Employee Profile Banner Card ────────────────── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 text-white font-extrabold text-2xl flex items-center justify-center shadow-inner shrink-0">
            {initials}
          </div>
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">{employee.username}</h3>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <SentimentBadge status={employee.status} />
              {insight && (
                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${riskClass}`}>
                  {insight.riskLevel} Risk Priority
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Highlight Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 bg-slate-50 border border-slate-100 rounded-xl p-4 w-full md:w-auto">
          <div className="text-center md:text-left">
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Sentiment Index</p>
            <p className="text-lg font-black text-slate-800 mt-0.5">{employee.averageScore.toFixed(1)} / 4.0</p>
          </div>
          <div className="text-center border-l border-slate-200 px-4">
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Total Pulses</p>
            <p className="text-lg font-black text-slate-800 mt-0.5">{employee.responseCount}</p>
          </div>
          <div className="text-center border-l border-slate-200 px-4 col-span-2 sm:col-span-1 border-t sm:border-t-0 pt-2 sm:pt-0">
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Last Active</p>
            <p className="text-xs font-bold text-slate-600 mt-1">{new Date(employee.lastResponseAt).toLocaleDateString()}</p>
          </div>
        </div>
      </div>

      {/* ── Main Dual-Column Content ───────────────────── */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column: AI HRBP Insight (2/3 width) */}
        <div className="lg:col-span-2 space-y-6">
          {/* AI report details */}
          {insight && (
            <div className="rounded-2xl border border-teal-200 bg-white p-6 shadow-sm space-y-6">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3 text-teal-800">
                <Brain className="text-teal-600" size={20} />
                <h4 className="text-sm font-extrabold tracking-tight">AI HRBP Contextual Insight</h4>
              </div>

              {/* Summary */}
              <div className="space-y-2">
                <h5 className="text-xs font-bold uppercase tracking-widest text-slate-400">Analysis Summary</h5>
                <p className="text-sm leading-relaxed text-slate-700 font-medium bg-slate-50 border border-slate-100 rounded-xl p-4">
                  "{insight.summary}"
                </p>
              </div>

              {/* Themes */}
              <div className="space-y-2">
                <h5 className="text-xs font-bold uppercase tracking-widest text-slate-400">Detected Work Environment Themes</h5>
                <div className="flex flex-wrap gap-2">
                  {insight.keyThemes.map((theme) => (
                    <span key={theme} className="rounded-full bg-teal-50/60 border border-teal-100 px-3 py-1 text-xs font-extrabold text-teal-800">
                      {theme}
                    </span>
                  ))}
                </div>
              </div>

              {/* Actionable HRBP Guidance */}
              <div className="space-y-2">
                <h5 className="text-xs font-bold uppercase tracking-widest text-slate-400">HRBP Guidance & Next Steps</h5>
                <div className="rounded-xl border border-amber-200 bg-amber-50/45 p-4">
                  <div className="flex gap-2">
                    <div className="h-5 w-5 rounded-full bg-amber-100 flex items-center justify-center text-amber-700 shrink-0 text-xs font-bold mt-0.5">!</div>
                    <p className="text-xs font-bold leading-relaxed text-amber-900">{insight.hrbpGuidance}</p>
                  </div>
                </div>
              </div>

              {/* Evidence */}
              <div className="space-y-2">
                <h5 className="text-xs font-bold uppercase tracking-widest text-slate-400">Pulse Survey Evidence</h5>
                <ul className="space-y-2">
                  {insight.evidence.map((item) => (
                    <li key={item} className="rounded-lg border border-slate-100 bg-slate-50/50 px-4 py-2.5 text-xs font-medium text-slate-600 leading-relaxed">
                      • {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Analytics & 1:1 Prompts (1/3 width) */}
        <div className="space-y-6">
          {/* Category score averages */}
          {context && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400">Sentiment By Category</h4>
              <div className="space-y-3.5">
                {Object.entries(context.categoryAverages).map(([cat, score]) => (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600 flex items-center gap-1.5 truncate">
                        <span>{CATEGORY_ICONS[cat] ?? "📊"}</span>
                        <span className="truncate">{cat}</span>
                      </span>
                      <span className={`font-bold shrink-0 ${score >= 3.2 ? "text-emerald-600" : score >= 2 ? "text-amber-600" : "text-rose-600"}`}>
                        {score.toFixed(1)}/4.0
                      </span>
                    </div>
                    <ScoreBar score={score} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Suggested 1:1 conversation starter prompts */}
          {insight && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/30 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-amber-100 pb-2">
                <h4 className="text-xs font-bold uppercase tracking-widest text-amber-800">1:1 Conversation Questions</h4>
                <button
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-[10px] font-extrabold text-amber-700 transition hover:bg-amber-100 shadow-sm"
                  onClick={handleCopyQuestions}
                  type="button"
                >
                  {copied ? (
                    <>
                      <Check size={11} className="text-emerald-600" />
                      <span className="text-emerald-600">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={11} />
                      <span>Copy All</span>
                    </>
                  )}
                </button>
              </div>

              <ol className="space-y-3">
                {insight.conversationQuestions.map((question, idx) => (
                  <li key={question} className="flex gap-3 text-xs leading-relaxed text-slate-700">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-extrabold text-amber-800 shadow-sm border border-amber-100">
                      {idx + 1}
                    </span>
                    <span>{question}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>

      {/* ══ 60-Day Category Comparison Card ══════════════════════════════ */}
      {temporal && (
        <div className="rounded-2xl border border-indigo-200 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-indigo-100 px-6 py-4 bg-gradient-to-r from-indigo-50 to-slate-50">
            <div className="flex items-center gap-2">
              <span className="text-base">📈</span>
              <h4 className="text-sm font-extrabold text-slate-800 tracking-tight">60-Day Period Comparison</h4>
              <span className="text-[10px] text-slate-400 font-medium">(Previous vs Current cycle)</span>
            </div>
            {/* Overall trend badge */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Overall:</span>
              <TrendBadge trend={temporal.overallTrend} />
            </div>
          </div>

          {!temporal.hasSufficientHistory ? (
            <div className="flex flex-col items-center justify-center py-10 text-center px-6">
              <span className="text-3xl">🕐</span>
              <p className="mt-3 text-sm font-bold text-slate-600">Not enough history for comparison</p>
              <p className="mt-1 text-xs text-slate-400 max-w-xs">
                Comparison data will appear once this employee has responded to the same questions in two separate 60-day windows.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {temporal.periodComparison.map((cat) => {
                const prevPct = (cat.previousScore / 4) * 100;
                const curPct = (cat.currentScore / 4) * 100;
                const prevColor = cat.previousScore >= 3.2 ? "bg-emerald-400" : cat.previousScore >= 2.0 ? "bg-amber-400" : "bg-rose-400";
                const curColor = cat.currentScore >= 3.2 ? "bg-emerald-500" : cat.currentScore >= 2.0 ? "bg-amber-500" : "bg-rose-500";
                return (
                  <div key={cat.category} className="px-6 py-4 hover:bg-slate-50/60 transition">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <span>{CATEGORY_ICONS[cat.category] ?? "📊"}</span>
                        <span>{cat.category}</span>
                      </span>
                      <TrendBadge trend={cat.trend} />
                    </div>
                    <div className="space-y-1.5">
                      {/* Previous bar */}
                      <div className="flex items-center gap-3">
                        <span className="w-20 text-right text-[10px] font-semibold text-slate-400 shrink-0">Before 60d</span>
                        <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`absolute inset-y-0 left-0 rounded-full transition-all duration-700 ${prevColor} opacity-60`}
                            style={{ width: cat.previousCount > 0 ? `${prevPct}%` : "0%" }}
                          />
                        </div>
                        <span className={`w-10 text-right text-[10px] font-bold shrink-0 ${
                          cat.previousCount > 0 ? "text-slate-600" : "text-slate-300"
                        }`}>
                          {cat.previousCount > 0 ? `${cat.previousScore.toFixed(1)}` : "—"}
                        </span>
                      </div>
                      {/* Current bar */}
                      <div className="flex items-center gap-3">
                        <span className="w-20 text-right text-[10px] font-semibold text-teal-600 shrink-0">Last 60d</span>
                        <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`absolute inset-y-0 left-0 rounded-full transition-all duration-700 ${curColor}`}
                            style={{ width: cat.currentCount > 0 ? `${curPct}%` : "0%" }}
                          />
                        </div>
                        <span className={`w-10 text-right text-[10px] font-bold shrink-0 ${
                          cat.currentCount > 0 ? "text-teal-700" : "text-slate-300"
                        }`}>
                          {cat.currentCount > 0 ? `${cat.currentScore.toFixed(1)}` : "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ══ Lifetime Wellness Trend Chart ══════════════════════════════════ */}
      {temporal && (
        <div className="rounded-2xl border border-teal-200 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center gap-2 border-b border-teal-100 px-6 py-4 bg-gradient-to-r from-teal-50 to-slate-50">
            <span className="text-base">📉</span>
            <h4 className="text-sm font-extrabold text-slate-800 tracking-tight">Lifetime Wellness Trend</h4>
            <span className="text-[10px] text-slate-400 font-medium">(Monthly average score)</span>
            {temporal.lifetimeTrend.length >= 2 && (
              <div className="ml-auto flex items-center gap-3 text-[10px] font-semibold">
                <span className="flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400"></span>Thriving ≥3.2</span>
                <span className="flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-400"></span>Pressure 2–3.2</span>
                <span className="flex items-center gap-1"><span className="inline-block w-2.5 h-2.5 rounded-full bg-rose-400"></span>At Risk &lt;2</span>
              </div>
            )}
          </div>
          <div className="px-6 py-5">
            <LifetimeTrendChart data={temporal.lifetimeTrend} />
          </div>
        </div>
      )}

      {/* ── Bottom Section: Recent Pulse Survey Logs ────── */}
      {context && context.recentResponses.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
            <div className="flex items-center gap-2 text-slate-800">
              <History size={16} className="text-slate-500" />
              <h4 className="text-sm font-extrabold tracking-tight">Recent Pulse Survey Log (Last 12 Submissions)</h4>
            </div>
            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-extrabold text-slate-600">
              {context.recentResponses.length} Entries
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-6 py-3">Date Answered</th>
                  <th className="px-6 py-3">Category</th>
                  <th className="px-6 py-3">Question Prompt</th>
                  <th className="px-6 py-3">Employee Response</th>
                  <th className="px-6 py-3 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {context.recentResponses.map((res, index) => {
                  const ratingColor = res.score >= 4
                    ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                    : res.score >= 3
                      ? "bg-teal-50 text-teal-700 border-teal-100"
                      : res.score >= 2
                        ? "bg-amber-50 text-amber-700 border-amber-100"
                        : "bg-rose-50 text-rose-700 border-rose-100";
                  return (
                    <tr key={index} className="hover:bg-slate-50/40 transition font-medium">
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-500">
                        {new Date(res.answeredAt).toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap font-bold text-slate-600">
                        {CATEGORY_ICONS[res.category] ?? "📊"} {res.category}
                      </td>
                      <td className="px-6 py-3.5 text-slate-700 max-w-sm">
                        {res.question}
                      </td>
                      <td className="px-6 py-3.5 font-semibold text-slate-800">
                        {res.selectedLabel}
                        {res.selectedDescription && (
                          <span className="block text-[10px] font-normal text-slate-400 mt-0.5">
                            {res.selectedDescription}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right whitespace-nowrap">
                        <span className={`inline-flex items-center justify-center rounded-lg border px-2 py-0.5 font-bold ${ratingColor}`}>
                          {res.score} / 4
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function DashboardApp() {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [history, setHistory] = useState<ResponseLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [selectedInsight, setSelectedInsight] = useState<EmployeeAiInsight | null>(null);
  const [selectedContext, setSelectedContext] = useState<EmployeeInsightContext | null>(null);
  const [selectedTemporal, setSelectedTemporal] = useState<EmployeeTemporalAnalysis | null>(null);
  const [insightEmployee, setInsightEmployee] = useState<EmployeeAnalytics | null>(null);
  const [insightLoadingFor, setInsightLoadingFor] = useState<string | null>(null);
  const [insightError, setInsightError] = useState<string | null>(null);

  // Create question form state
  const [newCategory, setNewCategory] = useState("Mood & Emotional Well-being");
  const [newText, setNewText] = useState("");
  const [opt1Label, setOpt1Label] = useState("");
  const [opt1Desc, setOpt1Desc] = useState("");
  const [opt2Label, setOpt2Label] = useState("");
  const [opt2Desc, setOpt2Desc] = useState("");
  const [opt3Label, setOpt3Label] = useState("");
  const [opt3Desc, setOpt3Desc] = useState("");
  const [opt4Label, setOpt4Label] = useState("");
  const [opt4Desc, setOpt4Desc] = useState("");
  const [formSuccess, setFormSuccess] = useState(false);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [analyticsRes, questionsRes, historyRes] = await Promise.all([
        fetch(`${API_BASE}/responses/analytics`),
        fetch(`${API_BASE}/questions`),
        fetch(`${API_BASE}/responses`)
      ]);

      if (!analyticsRes.ok || !questionsRes.ok || !historyRes.ok) {
        throw new Error("Failed to fetch data from backend. Is the server running on port 5000?");
      }

      const [analyticsData, questionsData, historyData] = await Promise.all([
        analyticsRes.json(),
        questionsRes.json(),
        historyRes.json()
      ]);

      setAnalytics(analyticsData);
      setQuestions(questionsData);
      setHistory(historyData);
      setLastRefreshed(new Date());
    } catch (err: any) {
      setError(err.message || "An error occurred while connecting to the backend.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleActivateQuestion = async (id: number) => {
    try {
      const res = await fetch(`${API_BASE}/questions/${id}/activate`, { method: "POST" });
      if (!res.ok) throw new Error("Failed to activate question");
      await fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText || !opt1Label || !opt2Label || !opt3Label || !opt4Label) {
      alert("Please fill in the question text and all 4 option labels.");
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: newCategory, text: newText,
          option1_label: opt1Label, option1_desc: opt1Desc || undefined, option1_value: opt1Label.toLowerCase().replace(/\s+/g, "_"),
          option2_label: opt2Label, option2_desc: opt2Desc || undefined, option2_value: opt2Label.toLowerCase().replace(/\s+/g, "_"),
          option3_label: opt3Label, option3_desc: opt3Desc || undefined, option3_value: opt3Label.toLowerCase().replace(/\s+/g, "_"),
          option4_label: opt4Label, option4_desc: opt4Desc || undefined, option4_value: opt4Label.toLowerCase().replace(/\s+/g, "_")
        })
      });
      if (!res.ok) throw new Error("Failed to create question");
      setNewText(""); setOpt1Label(""); setOpt1Desc(""); setOpt2Label(""); setOpt2Desc("");
      setOpt3Label(""); setOpt3Desc(""); setOpt4Label(""); setOpt4Desc("");
      setFormSuccess(true);
      setTimeout(() => setFormSuccess(false), 3000);
      await fetchData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const loadEmployeeInsight = async (employee: EmployeeAnalytics, refresh = false) => {
    setInsightEmployee(employee);
    setSelectedInsight(null);
    setSelectedContext(null);
    setSelectedTemporal(null);
    setInsightError(null);
    setInsightLoadingFor(employee.username);

    try {
      const [insightRes, contextRes, temporalRes] = await Promise.all([
        fetch(`${API_BASE}/employees/${encodeURIComponent(employee.username)}/insight${refresh ? "?refresh=true" : ""}`),
        fetch(`${API_BASE}/employees/${encodeURIComponent(employee.username)}/context`),
        fetch(`${API_BASE}/employees/${encodeURIComponent(employee.username)}/temporal-analysis`)
      ]);

      const insightData = await insightRes.json();
      if (!insightRes.ok) {
        throw new Error(insightData.error || "Failed to generate AI insight");
      }

      const contextData = await contextRes.json();
      if (!contextRes.ok) {
        throw new Error(contextData.error || "Failed to load employee history data");
      }

      // Temporal analysis is best-effort — if it fails, we still show the rest
      const temporalData = temporalRes.ok ? await temporalRes.json() : null;

      setSelectedInsight(insightData);
      setSelectedContext(contextData);
      setSelectedTemporal(temporalData);
    } catch (err: any) {
      setInsightError(err.message || "Failed to generate employee report");
    } finally {
      setInsightLoadingFor(null);
    }
  };

  const overallScore = (() => {
    if (!analytics || Object.keys(analytics.categoryAverages).length === 0) return 0;
    const vals = Object.values(analytics.categoryAverages).filter(v => v > 0);
    if (!vals.length) return 0;
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  })();

  const sentimentLabel = overallScore >= 3.2 ? "Positive" : overallScore >= 2.0 ? "Neutral" : "Critical";
  const sentimentColor = overallScore >= 3.2 ? "text-emerald-600" : overallScore >= 2.0 ? "text-amber-600" : "text-rose-600";
  const totalEmployees = (analytics?.moodDistribution.happy ?? 0) +
    (analytics?.moodDistribution.underPressure ?? 0) +
    (analytics?.moodDistribution.needsAttention ?? 0);

  const navItems: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard size={18} /> },
    { id: "questions", label: "Pulse Questions", icon: <HelpCircle size={18} /> },
    { id: "history", label: "Response Log", icon: <History size={18} /> },
    { id: "aiContext", label: "AI Context", icon: <Brain size={18} /> },
    { id: "userProfile", label: "User Profile", icon: <User size={18} /> }
  ];

  // Gather all employees across all three sentiment groups
  const allEmployees: EmployeeAnalytics[] = [
    ...(analytics?.topHappy ?? []),
    ...(analytics?.topUnderPressure ?? []),
    ...(analytics?.topNeedsAttention ?? [])
  ].reduce<EmployeeAnalytics[]>((acc, emp) => {
    if (!acc.find((e) => e.username === emp.username)) acc.push(emp);
    return acc;
  }, []);

  const [aiSearchQuery, setAiSearchQuery] = useState("");
  const [aiStatusFilter, setAiStatusFilter] = useState<"all" | EmployeeAnalytics["status"]>("all");

  const filteredEmployees = allEmployees.filter((emp) => {
    const matchesSearch = emp.username.toLowerCase().includes(aiSearchQuery.toLowerCase());
    const matchesStatus = aiStatusFilter === "all" || emp.status === aiStatusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-gradient-to-br from-slate-100 to-slate-200/60 font-sans text-slate-800"
      style={{ fontFamily: "'Inter', 'Segoe UI', sans-serif" }}>

      {/* ─── Sidebar ─────────────────────────────────────── */}
      <aside className="flex w-64 flex-col border-r border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 text-white shadow-lg shadow-teal-500/30">
              <Activity size={20} />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-slate-900">PulseAI</h1>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">HR Dashboard</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5">
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all ${activeTab === item.id
                ? "bg-teal-50 text-teal-700 shadow-sm"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}
              onClick={() => {
                setActiveTab(item.id);
                setInsightEmployee(null);
                setSelectedInsight(null);
                setSelectedContext(null);
                setInsightError(null);
              }}
              type="button"
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-slate-100 p-4 space-y-2">
          {lastRefreshed && (
            <p className="text-center text-[10px] text-slate-400">
              Updated {lastRefreshed.toLocaleTimeString()}
            </p>
          )}
          <button
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-600 shadow-sm transition hover:bg-slate-50 active:scale-95"
            onClick={fetchData}
            type="button"
          >
            <RefreshCw size={13} />
            <span>Refresh Data</span>
          </button>
        </div>
      </aside>

      {/* ─── Main ────────────────────────────────────────── */}
      <main className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-8 py-4 shadow-sm">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {activeTab === "overview" && "Organizational Health Overview"}
              {activeTab === "questions" && "Pulse Question Manager"}
              {activeTab === "history" && "Employee Response Log"}
              {activeTab === "aiContext" && "AI Employee Context"}
              {activeTab === "userProfile" && "HR Admin Profile"}
            </h2>
            <p className="text-xs font-medium text-slate-400 mt-0.5">
              {activeTab === "overview" && "Live sentiment analysis, KPIs and employee well-being metrics."}
              {activeTab === "questions" && "Deploy or create dynamic micro-surveys to workstation widgets."}
              {activeTab === "history" && "Audit log of all submitted workstation pulses."}
              {activeTab === "aiContext" && "Browse all employees and generate AI-powered HRBP insights."}
              {activeTab === "userProfile" && "Your HR admin account details, activity summary and system status."}
            </p>
          </div>

          {analytics?.activeQuestion && (
            <div className="flex items-center gap-2 rounded-full border border-teal-100 bg-teal-50/60 px-4 py-1.5">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-500" />
              </span>
              <span className="text-xs font-semibold text-teal-800">
                Active: <span className="font-bold">"{analytics.activeQuestion.text}"</span>
              </span>
            </div>
          )}
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-8">
          {/* Loading */}
          {isLoading && (
            <div className="flex h-64 flex-col items-center justify-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-teal-600" />
              <p className="text-sm font-semibold text-slate-500">Loading analytics…</p>
            </div>
          )}

          {/* Error */}
          {error && !isLoading && (
            <div className="mx-auto max-w-md rounded-2xl border border-rose-100 bg-rose-50 p-8 text-center shadow-sm">
              <AlertCircle size={40} className="mx-auto text-rose-400" />
              <h3 className="mt-3 text-base font-bold text-rose-900">Backend Not Reachable</h3>
              <p className="mt-2 text-sm text-rose-600">{error}</p>
              <p className="mt-2 rounded bg-rose-100 px-3 py-2 font-mono text-xs text-rose-500">
                Run: <strong>npm run server</strong>
              </p>
              <button
                className="mt-4 rounded-lg bg-rose-600 px-5 py-2 text-xs font-bold text-white shadow hover:bg-rose-700 transition"
                onClick={fetchData} type="button"
              >
                Retry Connection
              </button>
            </div>
          )}

          {!isLoading && !error && (
            <>
              {/* ════════ OVERVIEW TAB ════════ */}
              {activeTab === "overview" && (
                insightEmployee ? (
                  <EmployeeReportView
                    employee={insightEmployee}
                    context={selectedContext}
                    insight={selectedInsight}
                    temporal={selectedTemporal}
                    isLoading={insightLoadingFor === insightEmployee.username}
                    error={insightError}
                    onClose={() => {
                      setInsightEmployee(null);
                      setSelectedInsight(null);
                      setSelectedContext(null);
                      setSelectedTemporal(null);
                      setInsightError(null);
                    }}
                    onRefresh={() => void loadEmployeeInsight(insightEmployee, true)}
                  />
                ) : (
                  <div className="space-y-8">

                  {/* ── KPI Cards ── */}
                  <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
                    {/* Sentiment Score */}
                    <div className="col-span-1 flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Sentiment Index</p>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${overallScore >= 3.2 ? "bg-emerald-100 text-emerald-700" : overallScore >= 2.0 ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"}`}>
                          {sentimentLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-4">
                        <ScoreRing score={overallScore} />
                        <div>
                          <p className={`text-2xl font-extrabold ${sentimentColor}`}>{overallScore > 0 ? `${overallScore}/4.0` : "N/A"}</p>
                          <p className="text-xs text-slate-400 mt-0.5">Org average</p>
                        </div>
                      </div>
                    </div>

                    {/* Total Responses */}
                    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">Total Pulses</p>
                      <div className="flex items-end justify-between mt-auto">
                        <p className="text-3xl font-extrabold text-slate-900">{analytics?.totalResponses ?? 0}</p>
                        <div className="rounded-xl bg-sky-50 p-2.5 text-sky-500">
                          <Zap size={20} />
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-slate-400">Cumulative submissions</p>
                    </div>

                    {/* Active Workstations */}
                    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">Active Employees</p>
                      <div className="flex items-end justify-between mt-auto">
                        <p className="text-3xl font-extrabold text-slate-900">{analytics?.participationRate ?? 0}</p>
                        <div className="rounded-xl bg-teal-50 p-2.5 text-teal-500">
                          <Users size={20} />
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-slate-400">Unique respondents</p>
                    </div>

                    {/* HR Attention */}
                    <div className="flex flex-col rounded-2xl border border-rose-100 bg-white p-5 shadow-sm">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">Need HR Attention</p>
                      <div className="flex items-end justify-between mt-auto">
                        <p className="text-3xl font-extrabold text-rose-600">{analytics?.moodDistribution.needsAttention ?? 0}</p>
                        <div className="rounded-xl bg-rose-50 p-2.5 text-rose-500">
                          <AlertTriangle size={20} />
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-slate-400">
                        of {totalEmployees} total employees
                      </p>
                    </div>
                  </div>

                  {/* ── Sentiment Distribution + Category Scores ── */}
                  <div className="grid gap-6 lg:grid-cols-5">
                    {/* Sentiment Distribution donut-like */}
                    <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h3 className="text-sm font-bold text-slate-900 mb-1">Workforce Sentiment</h3>
                      <p className="text-xs text-slate-400 mb-5">Distribution across well-being states</p>

                      {totalEmployees === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-400">No data yet</div>
                      ) : (
                        <div className="space-y-4">
                          {[
                            { label: "Happy & Thriving", count: analytics?.moodDistribution.happy ?? 0, color: "bg-emerald-500", light: "bg-emerald-50", text: "text-emerald-700", icon: <Smile size={14} /> },
                            { label: "Under Pressure", count: analytics?.moodDistribution.underPressure ?? 0, color: "bg-amber-500", light: "bg-amber-50", text: "text-amber-700", icon: <AlertCircle size={14} /> },
                            { label: "Needs HR Attention", count: analytics?.moodDistribution.needsAttention ?? 0, color: "bg-rose-500", light: "bg-rose-50", text: "text-rose-700", icon: <AlertTriangle size={14} /> }
                          ].map(({ label, count, color, light, text, icon }) => (
                            <div key={label} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <div className={`flex items-center gap-1.5 font-semibold ${text}`}>{icon}{label}</div>
                                <span className="font-bold text-slate-700">{count} <span className="font-normal text-slate-400">({totalEmployees > 0 ? Math.round((count / totalEmployees) * 100) : 0}%)</span></span>
                              </div>
                              <div className={`h-2.5 w-full rounded-full ${light} overflow-hidden`}>
                                <div className={`h-full rounded-full ${color} transition-all duration-700`}
                                  style={{ width: `${totalEmployees > 0 ? (count / totalEmployees) * 100 : 0}%` }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Mini stat row */}
                      <div className="mt-6 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3">
                        <div className="text-center">
                          <p className="text-base font-extrabold text-emerald-600">{analytics?.moodDistribution.happy ?? 0}</p>
                          <p className="text-[9px] font-bold uppercase text-slate-400 tracking-wide">Happy</p>
                        </div>
                        <div className="text-center border-x border-slate-200">
                          <p className="text-base font-extrabold text-amber-600">{analytics?.moodDistribution.underPressure ?? 0}</p>
                          <p className="text-[9px] font-bold uppercase text-slate-400 tracking-wide">Pressure</p>
                        </div>
                        <div className="text-center">
                          <p className="text-base font-extrabold text-rose-600">{analytics?.moodDistribution.needsAttention ?? 0}</p>
                          <p className="text-[9px] font-bold uppercase text-slate-400 tracking-wide">Critical</p>
                        </div>
                      </div>
                    </div>

                    {/* Category Scores */}
                    <div className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h3 className="text-sm font-bold text-slate-900 mb-1">Category Performance</h3>
                      <p className="text-xs text-slate-400 mb-5">Average sentiment score per focus area (out of 4.0)</p>
                      <div className="space-y-4">
                        {analytics && Object.entries(analytics.categoryAverages).map(([cat, score]) => (
                          <div key={cat} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                                <span>{CATEGORY_ICONS[cat] ?? "📊"}</span>
                                {cat}
                              </span>
                              <span className={`font-bold ${score >= 3.2 ? "text-emerald-600" : score >= 2 ? "text-amber-600" : "text-rose-600"}`}>
                                {score > 0 ? `${score.toFixed(1)}/4.0` : "No data"}
                              </span>
                            </div>
                            <ScoreBar score={score} />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* ── Employee Lists ── */}
                  {history.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                      <Activity size={40} className="mx-auto text-slate-300" />
                      <h3 className="mt-4 text-base font-bold text-slate-700">No Response Data Yet</h3>
                      <p className="mt-2 text-sm text-slate-400 max-w-md mx-auto">
                        The database is seeded. Employees need to submit pulse answers from their desktop widget to see analytics here.
                      </p>
                      <div className="mt-5 inline-block rounded-xl bg-slate-50 border border-slate-200 px-6 py-3 text-xs text-slate-500 font-mono">
                        npm run dev → open widget → answer a question
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-6 lg:grid-cols-2">
                      {/* Top 10 Happy */}
                      <div className="rounded-2xl border border-emerald-200 bg-white shadow-sm overflow-hidden">
                        <div className="flex items-center justify-between border-b border-emerald-100 bg-gradient-to-r from-emerald-50 to-white px-5 py-4">
                          <div className="flex items-center gap-2 text-emerald-800">
                            <Star size={17} className="fill-emerald-400 text-emerald-400" />
                            <span className="font-bold text-sm">Top 10 Happiest Employees</span>
                          </div>
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            {analytics?.topHappy.length ?? 0}
                          </span>
                        </div>
                        <div className="divide-y divide-slate-50">
                          {analytics && analytics.topHappy.length > 0 ? (
                            analytics.topHappy.map((emp, idx) => (
                              <div key={emp.username} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50/60 transition">
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-xs font-extrabold text-emerald-700 shrink-0">
                                  {idx + 1}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <p className="font-bold text-sm text-slate-900 truncate flex items-center gap-1.5">
                                    {emp.username}
                                    {emp.lastEngagementAt && (
                                      <span title={`1:1 Logged on ${new Date(emp.lastEngagementAt).toLocaleDateString()}`}>
                                        <CheckCircle2 size={14} className="text-emerald-500" />
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[10px] text-slate-400 mt-0.5">
                                    {emp.responseCount} pulses · Last: {new Date(emp.lastResponseAt).toLocaleDateString()}
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <SentimentBadge status={emp.status} />
                                  <p className="mt-1 text-xs font-bold text-emerald-700">{emp.averageScore.toFixed(1)}/4.0</p>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="py-10 text-center text-sm text-slate-400">
                              <CheckCircle2 size={28} className="mx-auto mb-2 text-emerald-300" />
                              No employees in thriving state yet.
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Top 10 At-Risk */}
                      <div className="rounded-2xl border border-rose-200 bg-white shadow-sm overflow-hidden">
                        <div className="flex items-center justify-between border-b border-rose-100 bg-gradient-to-r from-rose-50 to-white px-5 py-4">
                          <div className="flex items-center gap-2 text-rose-800">
                            <AlertTriangle size={17} className="text-rose-400" />
                            <span className="font-bold text-sm">Top 10 Employees Needing Attention</span>
                          </div>
                          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                            {analytics?.topNeedsAttention.length ?? 0}
                          </span>
                        </div>
                        <div className="divide-y divide-slate-50">
                          {analytics && analytics.topNeedsAttention.length > 0 ? (
                            analytics.topNeedsAttention.map((emp, idx) => (
                              <div key={emp.username} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50/60 transition">
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-100 text-xs font-extrabold text-rose-700 shrink-0">
                                  {idx + 1}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <p className="font-bold text-sm text-slate-900 truncate flex items-center gap-1.5">
                                    {emp.username}
                                    {emp.lastEngagementAt && (
                                      <span title={`1:1 Logged on ${new Date(emp.lastEngagementAt).toLocaleDateString()}`}>
                                        <CheckCircle2 size={14} className="text-emerald-500" />
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[10px] text-slate-400 mt-0.5">
                                    {emp.responseCount} pulses · Last: {new Date(emp.lastResponseAt).toLocaleDateString()}
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <SentimentBadge status={emp.status} />
                                  <p className="mt-1 text-xs font-bold text-rose-700">{emp.averageScore.toFixed(1)}/4.0</p>
                                  <button
                                    className="mt-2 inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-extrabold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                                    disabled={insightLoadingFor === emp.username}
                                    onClick={() => void loadEmployeeInsight(emp)}
                                    type="button"
                                  >
                                    <Brain size={12} />
                                    {insightLoadingFor === emp.username ? "Analyzing" : "AI Context"}
                                  </button>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="py-10 text-center text-sm text-slate-400">
                              <CheckCircle2 size={28} className="mx-auto mb-2 text-emerald-300" />
                              No employees flagged for HR attention.
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Under Pressure full-width */}
                      <div className="lg:col-span-2 rounded-2xl border border-amber-200 bg-white shadow-sm overflow-hidden">
                        <div className="flex items-center justify-between border-b border-amber-100 bg-gradient-to-r from-amber-50 to-white px-5 py-4">
                          <div className="flex items-center gap-2 text-amber-800">
                            <TrendingDown size={17} className="text-amber-500" />
                            <span className="font-bold text-sm">Employees Under Pressure</span>
                          </div>
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                            {analytics?.topUnderPressure.length ?? 0}
                          </span>
                        </div>
                        {analytics && analytics.topUnderPressure.length > 0 ? (
                          <div className="grid grid-cols-1 divide-y divide-slate-50 sm:grid-cols-2 sm:divide-y-0">
                            {analytics.topUnderPressure.map((emp, idx) => (
                              <div key={emp.username}
                                className={`flex items-center gap-3 px-5 py-3 hover:bg-slate-50/60 transition ${idx % 2 === 0 ? "sm:border-r border-slate-50" : ""}`}>
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-xs font-extrabold text-amber-700 shrink-0">
                                  {idx + 1}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <p className="font-bold text-sm text-slate-900 truncate flex items-center gap-1.5">
                                    {emp.username}
                                    {emp.lastEngagementAt && (
                                      <span title={`1:1 Logged on ${new Date(emp.lastEngagementAt).toLocaleDateString()}`}>
                                        <CheckCircle2 size={14} className="text-emerald-500" />
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[10px] text-slate-400">{emp.responseCount} pulses</p>
                                </div>
                                <div className="text-right shrink-0">
                                  <SentimentBadge status={emp.status} />
                                  <p className="mt-1 text-xs font-bold text-amber-700">{emp.averageScore.toFixed(1)}/4.0</p>
                                  <button
                                    className="mt-2 inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-extrabold text-amber-700 transition hover:bg-amber-100 disabled:opacity-50"
                                    disabled={insightLoadingFor === emp.username}
                                    onClick={() => void loadEmployeeInsight(emp)}
                                    type="button"
                                  >
                                    <Brain size={12} />
                                    {insightLoadingFor === emp.username ? "Analyzing" : "AI Context"}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="py-10 text-center text-sm text-slate-400">No employees under pressure.</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                )
              )}

              {/* ════════ QUESTIONS TAB ════════ */}
              {activeTab === "questions" && (
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
                  <div className="lg:col-span-2 space-y-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h3 className="text-sm font-bold text-slate-900 mb-4">Pulse Question Bank ({questions.length})</h3>
                      <div className="space-y-3">
                        {questions.map((q) => {
                          const isActive = q.is_active === 1;
                          return (
                            <div key={q.id}
                              className={`rounded-xl border p-4 transition ${isActive ? "border-teal-300 bg-teal-50/30" : "border-slate-200 bg-white"}`}>
                              <div className="flex items-start justify-between gap-4">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                                      {CATEGORY_ICONS[q.category] ?? "📊"} {q.category}
                                    </span>
                                    {isActive && (
                                      <span className="animate-pulse rounded-full bg-teal-100 px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-teal-800">
                                        ● Active Pulse
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-sm font-bold text-slate-900">{q.text}</p>
                                </div>
                                {!isActive && (
                                  <button
                                    className="shrink-0 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow hover:bg-slate-700 transition"
                                    onClick={() => handleActivateQuestion(q.id)} type="button"
                                  >
                                    Deploy
                                  </button>
                                )}
                              </div>
                              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                                {[
                                  { label: q.option1_label, desc: q.option1_desc, score: "4 (Best)" },
                                  { label: q.option2_label, desc: q.option2_desc, score: "3" },
                                  { label: q.option3_label, desc: q.option3_desc, score: "2" },
                                  { label: q.option4_label, desc: q.option4_desc, score: "1 (Worst)" }
                                ].map(({ label, desc, score }) => (
                                  <div key={label} className="rounded-lg border border-slate-100 bg-slate-50/60 p-2">
                                    <span className="font-bold text-slate-700">{label}</span>
                                    {desc && <span className="block text-slate-400 mt-0.5">{desc}</span>}
                                    <span className="block text-[9px] text-slate-300 mt-0.5">Score: {score}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Create Question Form */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm h-fit">
                    <h3 className="text-sm font-bold text-slate-900 mb-1">Create Custom Pulse</h3>
                    <p className="text-xs text-slate-400 mb-4">Design a 4-option survey question.</p>

                    {formSuccess && (
                      <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
                        ✓ Question created and added to the database!
                      </div>
                    )}

                    <form onSubmit={handleCreateQuestion} className="space-y-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Category</label>
                        <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10">
                          {["Mood & Emotional Well-being", "Manager Interaction", "Recognition & Appreciation", "Workload & Stress", "Career Progression & Motivation", "Team Dynamics & Collaboration"].map(c => <option key={c}>{c}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Question Text</label>
                        <input type="text" placeholder="e.g. How supported did you feel today?" value={newText} onChange={e => setNewText(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10" />
                      </div>

                      <hr className="border-slate-100" />

                      {[
                        { n: 1, label: opt1Label, setLabel: setOpt1Label, desc: opt1Desc, setDesc: setOpt1Desc, hint: "Best — Score 4" },
                        { n: 2, label: opt2Label, setLabel: setOpt2Label, desc: opt2Desc, setDesc: setOpt2Desc, hint: "Good — Score 3" },
                        { n: 3, label: opt3Label, setLabel: setOpt3Label, desc: opt3Desc, setDesc: setOpt3Desc, hint: "Struggling — Score 2" },
                        { n: 4, label: opt4Label, setLabel: setOpt4Label, desc: opt4Desc, setDesc: setOpt4Desc, hint: "Critical — Score 1" }
                      ].map(({ n, label, setLabel, desc, setDesc, hint }) => (
                        <div key={n} className="space-y-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Option {n} — {hint}</p>
                          <div className="grid grid-cols-2 gap-2">
                            <input type="text" placeholder="Label" value={label} onChange={e => setLabel(e.target.value)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-teal-500" />
                            <input type="text" placeholder="Description" value={desc} onChange={e => setDesc(e.target.value)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-teal-500" />
                          </div>
                        </div>
                      ))}

                      <button type="submit"
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 py-2.5 text-sm font-bold text-white shadow-md shadow-teal-600/20 hover:bg-teal-700 transition active:scale-95">
                        <Plus size={15} />
                        Create Question
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* ════════ HISTORY TAB ════════ */}
              {activeTab === "history" && (
                <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                  <div className="border-b border-slate-100 px-6 py-4 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Response Audit Log</h3>
                      <p className="text-xs text-slate-400 mt-0.5">{history.length} total entries</p>
                    </div>
                    <Clock size={18} className="text-slate-400" />
                  </div>
                  {history.length === 0 ? (
                    <p className="py-16 text-center text-sm text-slate-400">No responses logged yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            <th className="px-5 py-3">Timestamp</th>
                            <th className="px-5 py-3">Employee</th>
                            <th className="px-5 py-3">Category</th>
                            <th className="px-5 py-3">Question</th>
                            <th className="px-5 py-3 text-right">Score</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {history.map((row) => (
                            <tr key={row.id} className="hover:bg-slate-50/60 transition">
                              <td className="px-5 py-3 text-xs text-slate-400">{new Date(row.answered_at).toLocaleString()}</td>
                              <td className="px-5 py-3 font-bold text-slate-900">{row.username}</td>
                              <td className="px-5 py-3">
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[9px] font-bold uppercase text-slate-500">
                                  {CATEGORY_ICONS[row.category] ?? "📊"} {row.category}
                                </span>
                              </td>
                              <td className="max-w-xs px-5 py-3 truncate text-slate-600">{row.question_text}</td>
                              <td className="px-5 py-3 text-right">
                                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                  row.selected_option === 1 ? "bg-emerald-100 text-emerald-700" :
                                  row.selected_option === 2 ? "bg-sky-100 text-sky-700" :
                                  row.selected_option === 3 ? "bg-amber-100 text-amber-700" :
                                  "bg-rose-100 text-rose-700"}`}>
                                  {row.selected_option === 1 && "4 — Best"}
                                  {row.selected_option === 2 && "3 — Good"}
                                  {row.selected_option === 3 && "2 — Warning"}
                                  {row.selected_option === 4 && "1 — Critical"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* ════════ AI CONTEXT TAB ════════ */}
              {activeTab === "aiContext" && (
                insightEmployee ? (
                  <EmployeeReportView
                    employee={insightEmployee}
                    context={selectedContext}
                    insight={selectedInsight}
                    temporal={selectedTemporal}
                    isLoading={insightLoadingFor === insightEmployee.username}
                    error={insightError}
                    onClose={() => {
                      setInsightEmployee(null);
                      setSelectedInsight(null);
                      setSelectedContext(null);
                      setSelectedTemporal(null);
                      setInsightError(null);
                    }}
                    onRefresh={() => void loadEmployeeInsight(insightEmployee, true)}
                  />
                ) : (
                  <div className="space-y-6">
                    {/* Search + Filter Bar */}
                    <div className="flex flex-col sm:flex-row gap-3">
                      <div className="relative flex-1">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search employee by username…"
                          value={aiSearchQuery}
                          onChange={(e) => setAiSearchQuery(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 shadow-sm"
                        />
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        {(["all", "Happy", "Under Pressure", "Needs HR Attention"] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setAiStatusFilter(f as typeof aiStatusFilter)}
                            className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
                              aiStatusFilter === f
                                ? "bg-teal-600 border-teal-600 text-white shadow-sm"
                                : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
                            }`}
                          >
                            {f === "all" ? "All Employees" : f}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Employee count label */}
                    <p className="text-xs text-slate-400 font-semibold">
                      Showing <span className="text-slate-700 font-bold">{filteredEmployees.length}</span> of {allEmployees.length} employees
                    </p>

                    {/* Employee Cards Grid */}
                    {filteredEmployees.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                        <Search size={36} className="mx-auto text-slate-300 mb-3" />
                        <p className="text-sm font-bold text-slate-600">No employees match your search.</p>
                        <p className="text-xs text-slate-400 mt-1">Try a different name or status filter.</p>
                      </div>
                    ) : (
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {filteredEmployees.map((emp) => {
                          const initials = emp.username.split(".").map((s) => s[0]).join("").toUpperCase().slice(0, 2);
                          const avatarColor =
                            emp.status === "Happy"
                              ? "from-emerald-400 to-emerald-600"
                              : emp.status === "Under Pressure"
                              ? "from-amber-400 to-amber-600"
                              : "from-rose-400 to-rose-600";
                          const borderColor =
                            emp.status === "Happy"
                              ? "border-emerald-100 hover:border-emerald-300"
                              : emp.status === "Under Pressure"
                              ? "border-amber-100 hover:border-amber-300"
                              : "border-rose-100 hover:border-rose-300";
                          const scoreColor =
                            emp.averageScore >= 3.2
                              ? "text-emerald-600"
                              : emp.averageScore >= 2.0
                              ? "text-amber-600"
                              : "text-rose-600";
                          return (
                            <div
                              key={emp.username}
                              className={`rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md ${borderColor}`}
                            >
                              {/* Avatar + name */}
                              <div className="flex items-center gap-3 mb-4">
                                <div className={`h-12 w-12 rounded-full bg-gradient-to-br ${avatarColor} text-white font-extrabold text-lg flex items-center justify-center shadow-inner shrink-0`}>
                                  {initials}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-extrabold text-sm text-slate-900 truncate">{emp.username}</p>
                                  <SentimentBadge status={emp.status} />
                                </div>
                              </div>

                              {/* Stat pills */}
                              <div className="grid grid-cols-2 gap-2 mb-4">
                                <div className="rounded-lg bg-slate-50 border border-slate-100 p-2 text-center">
                                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Score</p>
                                  <p className={`text-base font-black mt-0.5 ${scoreColor}`}>{emp.averageScore.toFixed(1)}<span className="text-xs font-semibold text-slate-400">/4.0</span></p>
                                </div>
                                <div className="rounded-lg bg-slate-50 border border-slate-100 p-2 text-center">
                                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Pulses</p>
                                  <p className="text-base font-black text-slate-800 mt-0.5">{emp.responseCount}</p>
                                </div>
                              </div>

                              <p className="text-[10px] text-slate-400 mb-3">
                                Last active: <span className="font-semibold text-slate-500">{new Date(emp.lastResponseAt).toLocaleDateString()}</span>
                              </p>

                              {/* AI Context button */}
                              <button
                                type="button"
                                disabled={insightLoadingFor === emp.username}
                                onClick={() => void loadEmployeeInsight(emp)}
                                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-2 text-xs font-extrabold text-teal-700 transition hover:bg-teal-100/80 active:scale-95 disabled:opacity-60"
                              >
                                <Brain size={13} />
                                {insightLoadingFor === emp.username ? "Generating…" : "View AI Context"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )
              )}

              {/* ════════ USER PROFILE TAB ════════ */}
              {activeTab === "userProfile" && (
                <div className="space-y-6 max-w-4xl">

                  {/* Profile Hero Card */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                      {/* Avatar */}
                      <div className="relative shrink-0">
                        <div className="h-24 w-24 rounded-2xl bg-gradient-to-br from-teal-500 to-teal-700 text-white font-extrabold text-3xl flex items-center justify-center shadow-lg shadow-teal-500/30">
                          HR
                        </div>
                        <span className="absolute -bottom-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-white">
                          <span className="h-2 w-2 rounded-full bg-white" />
                        </span>
                      </div>

                      {/* Info */}
                      <div className="flex-1 text-center sm:text-left">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-center sm:justify-start">
                          <h3 className="text-2xl font-extrabold text-slate-900">HR Administrator</h3>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 border border-teal-200 px-3 py-0.5 text-[10px] font-extrabold text-teal-800">
                            <Shield size={10} />
                            Admin Access
                          </span>
                        </div>
                        <p className="text-sm text-slate-400 mt-1 font-medium">PulseAI HRBP Platform · HR Dashboard</p>

                        <div className="mt-4 flex flex-wrap gap-3 justify-center sm:justify-start">
                          <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600">
                            <Clock size={12} className="text-slate-400" />
                            Session started today
                          </div>
                          <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600">
                            <Activity size={12} className="text-teal-500" />
                            System Online
                          </div>
                          <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600">
                            <Users size={12} className="text-slate-400" />
                            {totalEmployees} Employees Monitored
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: "Total Pulses Collected", value: analytics?.totalResponses ?? 0, icon: <Zap size={18} />, color: "bg-sky-50 text-sky-500 border-sky-100" },
                      { label: "Active Employees", value: analytics?.participationRate ?? 0, icon: <Users size={18} />, color: "bg-teal-50 text-teal-600 border-teal-100" },
                      { label: "Questions in Bank", value: questions.length, icon: <HelpCircle size={18} />, color: "bg-violet-50 text-violet-600 border-violet-100" },
                      { label: "Needing HR Attention", value: analytics?.moodDistribution.needsAttention ?? 0, icon: <AlertTriangle size={18} />, color: "bg-rose-50 text-rose-500 border-rose-100" }
                    ].map(({ label, value, icon, color }) => (
                      <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${color} mb-3`}>
                          {icon}
                        </div>
                        <p className="text-2xl font-extrabold text-slate-900">{value}</p>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-0.5">{label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Two column: Org Sentiment + System Info */}
                  <div className="grid gap-6 lg:grid-cols-2">
                    {/* Org sentiment summary */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h4 className="text-sm font-extrabold text-slate-900 mb-4">Organization Sentiment Summary</h4>
                      <div className="space-y-4">
                        {[
                          { label: "Happy & Thriving", count: analytics?.moodDistribution.happy ?? 0, color: "bg-emerald-500", light: "bg-emerald-100", text: "text-emerald-700" },
                          { label: "Under Pressure", count: analytics?.moodDistribution.underPressure ?? 0, color: "bg-amber-500", light: "bg-amber-100", text: "text-amber-700" },
                          { label: "Needs HR Attention", count: analytics?.moodDistribution.needsAttention ?? 0, color: "bg-rose-500", light: "bg-rose-100", text: "text-rose-700" }
                        ].map(({ label, count, color, light, text }) => (
                          <div key={label} className="space-y-1.5">
                            <div className="flex justify-between text-xs">
                              <span className={`font-bold ${text}`}>{label}</span>
                              <span className="font-bold text-slate-700">{count} <span className="font-normal text-slate-400">({totalEmployees > 0 ? Math.round((count / totalEmployees) * 100) : 0}%)</span></span>
                            </div>
                            <div className={`h-2 w-full rounded-full ${light} overflow-hidden`}>
                              <div className={`h-full rounded-full ${color} transition-all duration-700`}
                                style={{ width: `${totalEmployees > 0 ? (count / totalEmployees) * 100 : 0}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* System & Access Info */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h4 className="text-sm font-extrabold text-slate-900 mb-4">System & Access Information</h4>
                      <div className="space-y-3">
                        {[
                          { label: "Role", value: "HR Business Partner (Admin)" },
                          { label: "Platform", value: "PulseAI Workstation Intelligence" },
                          { label: "API Endpoint", value: "http://localhost:5000/api" },
                          { label: "Active Question", value: analytics?.activeQuestion ? `"${analytics.activeQuestion.text.slice(0, 40)}…"` : "None deployed" },
                          { label: "Last Refresh", value: lastRefreshed ? lastRefreshed.toLocaleTimeString() : "—" },
                          { label: "Dashboard Version", value: "v1.0 · PulseAI" }
                        ].map(({ label, value }) => (
                          <div key={label} className="flex items-start justify-between gap-4 py-2 border-b border-slate-50 last:border-0">
                            <span className="text-xs font-bold text-slate-400 shrink-0">{label}</span>
                            <span className="text-xs font-semibold text-slate-700 text-right">{value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Category Performance Panel */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h4 className="text-sm font-extrabold text-slate-900 mb-1">Category Sentiment Overview</h4>
                    <p className="text-xs text-slate-400 mb-5">Average score per pulse category across all employees</p>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {analytics && Object.entries(analytics.categoryAverages).map(([cat, score]) => {
                        const pct = (score / 4.0) * 100;
                        const color = score >= 3.2 ? "bg-emerald-500" : score >= 2.0 ? "bg-amber-500" : "bg-rose-500";
                        const textColor = score >= 3.2 ? "text-emerald-600" : score >= 2.0 ? "text-amber-600" : "text-rose-600";
                        return (
                          <div key={cat} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 space-y-2">
                            <div className="flex items-center gap-1.5">
                              <span>{CATEGORY_ICONS[cat] ?? "📊"}</span>
                              <span className="text-xs font-bold text-slate-700 truncate">{cat}</span>
                            </div>
                            <div className="relative h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                              <div className={`absolute inset-y-0 left-0 rounded-full ${color} transition-all duration-700`} style={{ width: `${pct}%` }} />
                            </div>
                            <p className={`text-sm font-extrabold ${textColor}`}>{score > 0 ? `${score.toFixed(1)} / 4.0` : "No data"}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
