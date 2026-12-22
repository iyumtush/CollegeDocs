import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  CheckCircle,
  Clock,
  FileText,
  XCircle,
  User,
  Mail,
  Building,
  Hash,
  Shield,
  Activity,
  Search,
  LogOut,
  Calendar,
  GraduationCap,
  MessageSquare,
  Check,
  AlertTriangle,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "../components/ui";
import { apiUrl, getAuthHeaders } from "../api/client";
import ThemeToggle from "../components/ThemeToggle";

function formatDate(val) {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export default function FacultyDashboardPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [requests, setRequests] = useState([]);
  const [attendanceInputs, setAttendanceInputs] = useState({});
  const [commentInputs, setCommentInputs] = useState({});
  const [processingId, setProcessingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("requests");
  const [historyTab, setHistoryTab] = useState("approved");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const prevVerificationRef = React.useRef(null);

  const handleLogout = useCallback(() => {
    sessionStorage.clear();
    navigate("/", { replace: true });
  }, [navigate]);

  useEffect(() => {
    const storedToken = sessionStorage.getItem("token");
    const savedUser = sessionStorage.getItem("user");

    if (!storedToken || !savedUser) {
      navigate("/", { replace: true });
      return;
    }

    const parsed = JSON.parse(savedUser);
    if (parsed.role !== "CLASS_INCHARGE" && parsed.role !== "HOD") {
      navigate("/", { replace: true });
      return;
    }

    setUser(parsed);
    setToken(storedToken);
    prevVerificationRef.current = parsed.verificationStatus || "APPROVED";
  }, [navigate]);

  const fetchMe = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl("/api/auth/me"), {
        headers: getAuthHeaders(token),
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      if (data.user.role !== "CLASS_INCHARGE" && data.user.role !== "HOD") {
        navigate("/", { replace: true });
        return;
      }
      const nextStatus = data.user.verificationStatus || "APPROVED";
      const prevStatus = prevVerificationRef.current;
      if (prevStatus && prevStatus !== nextStatus) {
        if (nextStatus === "APPROVED") {
          toast.success(
            "Your account has been verified by Admin! You can now approve student requests."
          );
        } else if (nextStatus === "REJECTED") {
          toast.error("Your faculty verification was rejected by Admin.");
        }
      }
      prevVerificationRef.current = nextStatus;
      sessionStorage.setItem("user", JSON.stringify(data.user));
      setUser(data.user);
    } catch (err) {
      console.error("User fetch failed", err);
    }
  }, [token, navigate, handleLogout]);

  const fetchRequests = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl("/api/requests"), {
        headers: getAuthHeaders(token),
      });
      if (res.status === 401) {
        handleLogout();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        const incoming = Array.isArray(data) ? data : data.requests || data.data || [];
        setRequests(incoming);
      }
    } catch (err) {
      console.error("Fetch failed", err);
    } finally {
      setLoading(false);
    }
  }, [token, handleLogout]);

  useEffect(() => {
    if (!token) return;
    fetchMe();
    fetchRequests();
    const interval = setInterval(() => {
      fetchMe();
      fetchRequests();
    }, 5000);
    return () => clearInterval(interval);
  }, [token, fetchMe, fetchRequests]);

  const updateStatus = async (id, status) => {
    if (!token || !user) return;
    try {
      setProcessingId(`${id}-${status}`);
      const mappedStatus =
        status === "APPROVED"
          ? user.role === "CLASS_INCHARGE"
            ? "CLASS_INCHARGE_APPROVED"
            : "HOD_APPROVED"
          : "REJECTED";

      const comment = (commentInputs[id] || "").trim();
      const payload = {
        status: mappedStatus,
        attendancePercentage:
          attendanceInputs[id] && attendanceInputs[id] !== ""
            ? Number(attendanceInputs[id])
            : undefined,
      };
      if (comment) {
        if (user.role === "CLASS_INCHARGE") payload.classInchargeComment = comment;
        else payload.hodComment = comment;
      }

      const res = await fetch(apiUrl(`/api/requests/${id}`), {
        method: "PATCH",
        headers: getAuthHeaders(token, { "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        if (status === "APPROVED") {
          toast.success(
            user.role === "CLASS_INCHARGE"
              ? "Request approved and forwarded to HOD"
              : "Request approved & PDF certificate generated"
          );
        } else {
          toast.error("Request rejected successfully");
        }
        setCommentInputs((prev) => ({ ...prev, [id]: "" }));
        await fetchRequests();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.message || "Failed to update request status");
      }
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong");
    } finally {
      setProcessingId(null);
    }
  };

  if (!user || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-6">
        <div className="mx-auto max-w-7xl animate-pulse space-y-6">
          <div className="h-16 rounded-2xl bg-white/80 border border-gray-200" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-28 rounded-2xl bg-white/80 border border-gray-200" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="h-96 rounded-2xl bg-white/80 border border-gray-200" />
            <div className="lg:col-span-2 h-[500px] rounded-2xl bg-white/80 border border-gray-200" />
          </div>
        </div>
      </div>
    );
  }

  const isCI = user.role === "CLASS_INCHARGE";
  const verificationStatus = user.verificationStatus || "APPROVED";
  const isVerified = verificationStatus === "APPROVED";
  const pending = requests.filter((r) => r.status === "PENDING").length;
  const waiting = requests.filter((r) => r.status === "CLASS_INCHARGE_APPROVED").length;
  const approved = requests.filter((r) => r.status === "HOD_APPROVED").length;
  const rejected = requests.filter((r) => r.status === "REJECTED").length;
  const actionNeeded = isCI ? pending : waiting;
  const processedCount = approved + rejected;
  const approvalRate = processedCount > 0 ? Math.round((approved / processedCount) * 100) : 0;

  const activeRequests = requests.filter(
    (r) => r.status === "PENDING" || r.status === "CLASS_INCHARGE_APPROVED"
  );
  const filteredActive = activeRequests.filter((r) => {
    const typeUpper = (r.documentType || "").toUpperCase();
    const matchesType = typeFilter === "ALL" || typeUpper.includes(typeFilter);
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (r.documentType || "").toLowerCase().includes(q) ||
      (r.purpose || "").toLowerCase().includes(q) ||
      (r.student?.name || "").toLowerCase().includes(q) ||
      (r.student?.email || "").toLowerCase().includes(q);
    return matchesType && matchesQuery;
  });

  const approvedHistory = requests.filter((r) => r.status === "HOD_APPROVED");
  const rejectedHistory = requests.filter((r) => r.status === "REJECTED");

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      {/* Sticky Frosted Glass Header */}
      <header className="border-b border-gray-200/80 bg-white/85 backdrop-blur-md sticky top-0 z-40 shadow-xs animate-fade-in">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <img
                src="/collegedocs-logo.png"
                alt="CollegeDocs Logo"
                className="w-10 h-10 object-contain"
              />
              <div>
                <h1 className="text-lg font-bold text-gray-900 leading-tight">CollegeDocs</h1>
                <p className="text-[11px] font-medium text-blue-600">
                  Faculty Portal • KDKCE Nagpur
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              <ThemeToggle />
              <Badge
                variant="outline"
                className="hidden lg:inline-flex border-blue-200 bg-blue-50 text-blue-700 px-3 py-1"
              >
                <Shield className="mr-1.5 h-3 w-3" />
                {isCI ? "Level 1 • Class Incharge" : "Level 2 • HOD"}
              </Badge>
              <div className="hidden md:flex items-center gap-2 rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
                <span className="h-2 w-2 rounded-full bg-green-500 animate-live-dot" />
                Auto-sync active
              </div>
              <div className="hidden sm:flex flex-col items-end text-right">
                <span className="text-sm font-semibold text-gray-900 leading-tight">
                  {user.name}
                </span>
                <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">
                  {isCI ? "Class Incharge" : user.role}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 transition-all"
                onClick={handleLogout}
              >
                <LogOut className="mr-1.5 h-3.5 w-3.5" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
        {/* Admin Verification Status Banner */}
        {!isVerified && (
          <Card
            className={`rounded-2xl border animate-fade-up ${
              verificationStatus === "REJECTED"
                ? "border-red-200 bg-red-50/90"
                : "border-yellow-200 bg-yellow-50/90"
            }`}
          >
            <CardContent className="p-5 flex items-start gap-3.5">
              <AlertTriangle
                className={`h-5 w-5 shrink-0 mt-0.5 ${
                  verificationStatus === "REJECTED" ? "text-red-600" : "text-yellow-600"
                }`}
              />
              <div className="space-y-1">
                <h3
                  className={`text-sm font-bold ${
                    verificationStatus === "REJECTED" ? "text-red-900" : "text-yellow-900"
                  }`}
                >
                  {verificationStatus === "REJECTED"
                    ? "Faculty Verification Rejected by Admin"
                    : user.domainUnverified
                    ? `Unverified Email Domain (${user.emailDomain ? `@${user.emailDomain}` : "Pending"}) — Admin Verification Required`
                    : "Account Pending Admin Verification"}
                </h3>
                <p
                  className={`text-xs leading-relaxed ${
                    verificationStatus === "REJECTED" ? "text-red-700" : "text-yellow-800"
                  }`}
                >
                  {verificationStatus === "REJECTED"
                    ? "Your account could not be verified by the college administrator, so approval actions are disabled. Please contact the Admin or College Department for login and registration verification."
                    : user.domainUnverified
                    ? `Your email domain (${user.emailDomain ? `@${user.emailDomain}` : user.email}) is not on the verified domain list. Please contact the Admin or College Department for login and registration verification. Once verified, you will be notified by email and this dashboard will unlock automatically.`
                    : "Your registration is under review by the college administrator. Once verified, you will be notified by email and this dashboard will unlock automatically."}
                </p>
                {user.verificationNote && (
                  <p className="text-xs font-medium text-gray-800 pt-1">
                    <strong>Admin Remark:</strong> {user.verificationNote}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* 4 KPI Summary Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="relative overflow-hidden rounded-2xl border-yellow-100 bg-white card-hover animate-fade-up stagger-1">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Pending Review
                </p>
                <h3 className="text-3xl font-bold text-yellow-600">{pending}</h3>
                <p className="text-[11px] text-gray-500">Awaiting Level 1</p>
              </div>
              <div className="rounded-2xl bg-yellow-50 border border-yellow-100 p-3 text-yellow-600">
                <Clock className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="h-1 w-full bg-yellow-400" />
          </Card>

          <Card className="relative overflow-hidden rounded-2xl border-blue-100 bg-white card-hover animate-fade-up stagger-2">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Waiting HOD
                </p>
                <h3 className="text-3xl font-bold text-blue-600">{waiting}</h3>
                <p className="text-[11px] text-gray-500">Awaiting Level 2</p>
              </div>
              <div className="rounded-2xl bg-blue-50 border border-blue-100 p-3 text-blue-600">
                <Activity className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="h-1 w-full bg-blue-500" />
          </Card>

          <Card className="relative overflow-hidden rounded-2xl border-green-100 bg-white card-hover animate-fade-up stagger-3">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Final Approved
                </p>
                <h3 className="text-3xl font-bold text-green-600">{approved}</h3>
                <p className="text-[11px] text-green-600 font-medium">Certificates issued</p>
              </div>
              <div className="rounded-2xl bg-green-50 border border-green-100 p-3 text-green-600">
                <CheckCircle className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="h-1 w-full bg-green-500" />
          </Card>

          <Card className="relative overflow-hidden rounded-2xl border-red-100 bg-white card-hover animate-fade-up stagger-4">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Rejected
                </p>
                <h3 className="text-3xl font-bold text-red-600">{rejected}</h3>
                <p className="text-[11px] text-gray-500">Declined requests</p>
              </div>
              <div className="rounded-2xl bg-red-50 border border-red-100 p-3 text-red-600">
                <XCircle className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="h-1 w-full bg-red-500" />
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 items-start">
          {/* Sticky Left Profile Sidebar */}
          <div className="lg:col-span-1 lg:sticky lg:top-24 space-y-6 animate-fade-up stagger-2">
            <Card className="overflow-hidden rounded-2xl border border-gray-200 shadow-sm bg-white">
              <div className="h-24 banner-pattern flex items-start justify-end p-4">
                <Badge className="bg-white/20 text-white border border-white/30 backdrop-blur-sm uppercase tracking-wider text-[10px] px-3 py-1">
                  {isCI ? "Class Incharge" : user.role}
                </Badge>
              </div>
              <div className="-mt-11 flex flex-col items-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-blue-600 to-indigo-600 text-2xl font-bold text-white shadow-md">
                  {(user.name || "F").charAt(0).toUpperCase()}
                </div>
                <div className="mt-3 text-center px-4">
                  <h2 className="text-xl font-bold text-gray-900">{user.name}</h2>
                  <p className="text-xs text-gray-500 mt-0.5">{user.email}</p>
                </div>
              </div>
              <CardContent className="p-6 space-y-4">
                <div className="border-t border-gray-100 pt-4 space-y-3">
                  <div className="flex items-start text-sm">
                    <Building className="mr-3 h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                    <span className="text-gray-500 w-24 shrink-0 font-medium">Department</span>
                    <span className="text-gray-900 font-semibold leading-snug">
                      {user.branch || "-"}
                    </span>
                  </div>
                  {user.section && (
                    <div className="flex items-center text-sm">
                      <Hash className="mr-3 h-4 w-4 text-blue-500 shrink-0" />
                      <span className="text-gray-500 w-24 shrink-0 font-medium">Section</span>
                      <span className="text-gray-900 font-semibold">{user.section}</span>
                    </div>
                  )}
                  <div className="flex items-center text-sm">
                    <Shield className="mr-3 h-4 w-4 text-blue-500 shrink-0" />
                    <span className="text-gray-500 w-24 shrink-0 font-medium">Auth Level</span>
                    <span className="text-gray-900 font-semibold">
                      {isCI ? "Level 1 (CI)" : "Level 2 (HOD)"}
                    </span>
                  </div>
                  <div className="flex items-center text-sm">
                    <CheckCircle
                      className={`mr-3 h-4 w-4 shrink-0 ${
                        isVerified
                          ? "text-green-600"
                          : verificationStatus === "REJECTED"
                          ? "text-red-500"
                          : "text-yellow-500"
                      }`}
                    />
                    <span className="text-gray-500 w-24 shrink-0 font-medium">Verified</span>
                    <span
                      className={`font-semibold ${
                        isVerified
                          ? "text-green-700"
                          : verificationStatus === "REJECTED"
                          ? "text-red-600"
                          : "text-yellow-700"
                      }`}
                    >
                      {isVerified
                        ? "Verified"
                        : verificationStatus === "REJECTED"
                        ? "Rejected"
                        : "Pending"}
                    </span>
                  </div>
                </div>

                <div className="border-t border-gray-100 pt-4">
                  <Button
                    variant="ghost"
                    className="w-full rounded-xl h-10 text-red-600 hover:bg-red-50 hover:text-red-700 text-xs font-semibold"
                    onClick={handleLogout}
                  >
                    Sign Out
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Queue Overview Card (from Stitch design) */}
            <Card className="rounded-2xl border border-blue-100 bg-blue-50/50 shadow-none">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-blue-800">Queue Overview</span>
                  <span className="text-xs font-bold text-blue-600 bg-white px-2.5 py-0.5 rounded-full border border-blue-100">
                    {actionNeeded} to review
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-gray-600">
                    <span>Approval Rate</span>
                    <span className="font-semibold text-gray-900">{approvalRate}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-blue-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-700"
                      style={{ width: `${approvalRate}%` }}
                    />
                  </div>
                </div>
                <p className="text-xs text-gray-600">
                  {isCI
                    ? "Approve pending requests to forward them to the HOD."
                    : "Approving a request automatically generates the signed PDF & QR code."}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Right Review Workspace */}
          <div className="lg:col-span-2 space-y-5 animate-fade-up stagger-3">
            {/* Primary Tabs */}
            <div className="grid grid-cols-2 w-full sm:w-fit rounded-xl bg-gray-100 p-1 gap-1 border border-gray-200/70">
              <button
                type="button"
                onClick={() => setActiveTab("requests")}
                className={`rounded-lg px-5 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
                  activeTab === "requests"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <span>Active Requests</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === "requests"
                      ? "bg-blue-50 text-blue-600"
                      : "bg-gray-200/70 text-gray-600"
                  }`}
                >
                  {activeRequests.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className={`rounded-lg px-5 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
                  activeTab === "history"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <span>History Log</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    activeTab === "history"
                      ? "bg-blue-50 text-blue-600"
                      : "bg-gray-200/70 text-gray-600"
                  }`}
                >
                  {processedCount}
                </span>
              </button>
            </div>

            {/* Search & Document Type Filter Pills */}
            {activeTab === "requests" && activeRequests.length > 0 && (
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white p-3 rounded-2xl border border-gray-200/80 shadow-xs">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search student, email, or document..."
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-gray-200 text-sm bg-gray-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "ALL", label: "All" },
                    { id: "BONAFIDE", label: "Bonafide" },
                    { id: "ATTENDANCE", label: "Attendance" },
                    { id: "RECOMMENDATION", label: "Recommendation" },
                    { id: "CHARACTER", label: "Character" },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setTypeFilter(pill.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        typeFilter === pill.id
                          ? "bg-blue-600 text-white shadow-xs"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200/80"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ACTIVE REQUESTS TAB */}
            {activeTab === "requests" && (
              <div key="faculty-active" className="space-y-4 animate-tab-enter">
                {activeRequests.length === 0 ? (
                  <Card className="border-dashed border-2 border-blue-200 bg-white rounded-2xl">
                    <CardContent className="py-14 text-center">
                      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-100">
                        <FileText className="h-7 w-7" />
                      </div>
                      <h3 className="mb-2 text-lg font-bold text-gray-900">All Caught Up</h3>
                      <p className="text-sm text-gray-500 max-w-sm mx-auto">
                        All student document requests have been processed. New submissions will appear here automatically.
                      </p>
                    </CardContent>
                  </Card>
                ) : filteredActive.length === 0 ? (
                  <Card className="rounded-2xl border border-gray-200 bg-white">
                    <CardContent className="py-12 text-center text-sm text-gray-500">
                      No active requests match your search or filter.
                    </CardContent>
                  </Card>
                ) : (
                  filteredActive.map((req, idx) => {
                    const canAct =
                      (isCI && req.status === "PENDING") ||
                      (!isCI && req.status === "CLASS_INCHARGE_APPROVED");
                    const isApproving = processingId === `${req.id}-APPROVED`;
                    const isRejecting = processingId === `${req.id}-REJECTED`;

                    return (
                      <Card
                        key={req.id}
                        className="overflow-hidden border border-gray-200 bg-white rounded-2xl card-hover animate-fade-up"
                        style={{ animationDelay: `${Math.min(idx * 55, 250)}ms` }}
                      >
                        <CardHeader className="pb-4">
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <div className="rounded-xl bg-blue-50 border border-blue-100 p-2.5 text-blue-600 shrink-0">
                                <GraduationCap className="h-5 w-5" />
                              </div>
                              <div>
                                <CardTitle className="text-lg font-bold text-gray-900">
                                  {req.documentType} Certificate
                                </CardTitle>
                                <CardDescription className="text-xs mt-1 text-gray-500 flex items-center gap-1.5">
                                  <Calendar className="h-3.5 w-3.5" />
                                  Requested on {formatDate(req.createdAt)}
                                </CardDescription>
                              </div>
                            </div>
                            <Badge
                              className={`text-xs px-3 py-1 rounded-full font-semibold border ${
                                req.status === "CLASS_INCHARGE_APPROVED"
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : "bg-yellow-50 text-yellow-700 border-yellow-200"
                              }`}
                            >
                              {req.status === "PENDING" ? "With Class Incharge" : "With HOD"}
                            </Badge>
                          </div>
                        </CardHeader>

                        <CardContent className="space-y-4">
                          {/* Student & Academic Context */}
                          <div className="bg-gray-50/70 rounded-xl p-4 border border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div className="space-y-2">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block">
                                Student Information
                              </span>
                              <div className="flex items-center text-gray-800">
                                <User className="mr-2 h-3.5 w-3.5 text-blue-500 shrink-0" />
                                <strong className="font-semibold">{req.student?.name}</strong>
                              </div>
                              <div className="flex items-center text-gray-600">
                                <Mail className="mr-2 h-3.5 w-3.5 text-gray-400 shrink-0" />
                                <span className="truncate">{req.student?.email}</span>
                              </div>
                              <div className="flex items-center text-gray-600">
                                <Building className="mr-2 h-3.5 w-3.5 text-gray-400 shrink-0" />
                                <span>{req.student?.branch}</span>
                              </div>
                              {req.student?.section && (
                                <div className="flex items-center text-gray-600">
                                  <Hash className="mr-2 h-3.5 w-3.5 text-gray-400 shrink-0" />
                                  <span>Section {req.student.section}</span>
                                </div>
                              )}
                            </div>

                            <div className="space-y-1.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block">
                                Academic Context
                              </span>
                              <div>
                                <span className="font-medium text-gray-500">Course:</span>{" "}
                                <span className="font-semibold text-gray-800">{req.course || "-"}</span>
                              </div>
                              <div>
                                <span className="font-medium text-gray-500">Year:</span>{" "}
                                <span className="font-semibold text-gray-800">{req.yearOfStudy || "-"}</span>
                              </div>
                              <div>
                                <span className="font-medium text-gray-500">Semester:</span>{" "}
                                <span className="font-semibold text-gray-800">{req.semester || "-"}</span>
                              </div>
                              <div>
                                <span className="font-medium text-gray-500">Session:</span>{" "}
                                <span className="font-semibold text-gray-800">{req.academicSession || "-"}</span>
                              </div>
                              {req.attendancePercentage != null && (
                                <div>
                                  <span className="font-medium text-gray-500">Attendance:</span>{" "}
                                  <span className="font-semibold text-green-700">
                                    {req.attendancePercentage}%
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Purpose */}
                          <div className="space-y-1.5 text-sm">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block">
                              Request Purpose
                            </span>
                            <p className="text-gray-700 font-medium leading-relaxed bg-gray-50 rounded-xl p-3.5 border border-gray-100">
                              {req.purpose}
                            </p>
                          </div>

                          {/* Class Incharge comment shown to HOD */}
                          {!isCI && req.classInchargeComments && (
                            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3 text-xs">
                              <strong className="text-blue-700">Class Incharge Remark:</strong>{" "}
                              <span className="text-gray-700">{req.classInchargeComments}</span>
                            </div>
                          )}

                          {/* Attendance input for CI */}
                          {isCI &&
                            (req.documentType || "").toUpperCase().includes("ATTENDANCE") &&
                            req.status === "PENDING" && (
                              <div className="bg-blue-50/60 rounded-xl p-4 border border-blue-100 space-y-2">
                                <label className="block text-xs font-semibold text-blue-900 uppercase tracking-wider">
                                  Attendance Percentage (%)
                                </label>
                                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    value={attendanceInputs[req.id] || ""}
                                    onChange={(e) =>
                                      setAttendanceInputs((prev) => ({
                                        ...prev,
                                        [req.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="e.g. 85.50"
                                    className="w-36 border border-blue-200 rounded-xl px-3 py-2 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                                  />
                                  <span className="text-xs text-gray-600">
                                    Required before approving Attendance certificates.
                                  </span>
                                </div>
                              </div>
                            )}

                          {/* Action controls */}
                          {canAct && (
                            <div className="pt-3 border-t border-gray-100 space-y-3">
                              <div className="relative">
                                <MessageSquare className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                                <input
                                  type="text"
                                  value={commentInputs[req.id] || ""}
                                  onChange={(e) =>
                                    setCommentInputs((prev) => ({
                                      ...prev,
                                      [req.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Optional remark or rejection reason..."
                                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-gray-200 text-xs bg-gray-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition"
                                />
                              </div>

                              <div className="flex flex-wrap items-center gap-3">
                                <Button
                                  disabled={!isVerified || isApproving || isRejecting}
                                  className="bg-green-600 hover:bg-green-700 text-white rounded-xl h-10 px-5 font-semibold shadow-xs transition-all active:scale-[0.98]"
                                  onClick={() => {
                                    if (
                                      isCI &&
                                      (req.documentType || "").toUpperCase().includes("ATTENDANCE") &&
                                      !attendanceInputs[req.id]
                                    ) {
                                      toast.error("Please enter attendance percentage");
                                      return;
                                    }
                                    updateStatus(req.id, "APPROVED");
                                  }}
                                >
                                  {isApproving ? (
                                    <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                  ) : (
                                    <Check className="mr-1.5 h-4 w-4" />
                                  )}
                                  {isCI ? "Approve & Forward" : "Approve & Issue PDF"}
                                </Button>
                                <Button
                                  variant="outline"
                                  disabled={!isVerified || isApproving || isRejecting}
                                  className="bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-red-200 rounded-xl h-10 px-5 font-semibold transition-all active:scale-[0.98]"
                                  onClick={() => updateStatus(req.id, "REJECTED")}
                                >
                                  {isRejecting ? (
                                    <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-red-600 border-t-transparent" />
                                  ) : (
                                    <XCircle className="mr-1.5 h-4 w-4" />
                                  )}
                                  Reject
                                </Button>
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            )}

            {/* HISTORY LOG TAB */}
            {activeTab === "history" && (
              <div key="faculty-history" className="space-y-5 animate-tab-enter">
                <div className="flex gap-2 bg-gray-100 rounded-xl p-1 w-fit border border-gray-200/70">
                  <button
                    type="button"
                    onClick={() => setHistoryTab("approved")}
                    className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      historyTab === "approved"
                        ? "bg-green-600 text-white shadow-sm"
                        : "text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    Approved History ({approvedHistory.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryTab("rejected")}
                    className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      historyTab === "rejected"
                        ? "bg-red-600 text-white shadow-sm"
                        : "text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    Rejected History ({rejectedHistory.length})
                  </button>
                </div>

                {historyTab === "approved" ? (
                  <Card key="hist-app" className="rounded-2xl border border-gray-200 bg-white animate-tab-enter">
                    <CardHeader className="border-b border-gray-100 pb-4">
                      <CardTitle className="text-lg font-bold text-gray-900">Approved History</CardTitle>
                      <CardDescription className="text-xs">List of approved requests</CardDescription>
                    </CardHeader>
                    <CardContent className="p-6">
                      {approvedHistory.length === 0 ? (
                        <div className="py-8 text-center text-sm text-gray-500">
                          <CheckCircle className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                          No approved history records.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {approvedHistory.map((r, i) => (
                            <div
                              key={r.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-green-100 bg-green-50/40 p-4 card-hover animate-fade-up"
                              style={{ animationDelay: `${Math.min(i * 45, 220)}ms` }}
                            >
                              <div className="space-y-1">
                                <p className="font-bold text-sm text-gray-900">
                                  {r.documentType} Certificate
                                </p>
                                <p className="text-xs text-gray-600 font-medium">
                                  Student: {r.student?.name} ({r.student?.branch})
                                </p>
                                <p className="text-[11px] text-gray-400">
                                  Approved on {formatDate(r.createdAt)}
                                </p>
                              </div>
                              <Badge className="bg-green-600 text-white border-0 self-start sm:self-center">
                                Approved
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ) : (
                  <Card key="hist-rej" className="rounded-2xl border border-gray-200 bg-white animate-tab-enter">
                    <CardHeader className="border-b border-gray-100 pb-4">
                      <CardTitle className="text-lg font-bold text-gray-900">Rejected History</CardTitle>
                      <CardDescription className="text-xs">List of rejected requests</CardDescription>
                    </CardHeader>
                    <CardContent className="p-6">
                      {rejectedHistory.length === 0 ? (
                        <div className="py-8 text-center text-sm text-gray-500">
                          <XCircle className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                          No rejected history records.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {rejectedHistory.map((r, i) => (
                            <div
                              key={r.id}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-red-100 bg-red-50/40 p-4 card-hover animate-fade-up"
                              style={{ animationDelay: `${Math.min(i * 45, 220)}ms` }}
                            >
                              <div className="space-y-1">
                                <p className="font-bold text-sm text-gray-900">
                                  {r.documentType} Certificate
                                </p>
                                <p className="text-xs text-gray-600 font-medium">
                                  Student: {r.student?.name} ({r.student?.branch})
                                </p>
                                <p className="text-[11px] text-gray-400">
                                  Rejected on {formatDate(r.createdAt)}
                                </p>
                              </div>
                              <Badge className="bg-red-600 text-white border-0 self-start sm:self-center">
                                Rejected
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
