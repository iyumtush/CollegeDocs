import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  ShieldCheck,
  Clock,
  CheckCircle,
  XCircle,
  Users,
  Search,
  LogOut,
  Building,
  Hash,
  Mail,
  Calendar,
  RefreshCw,
  MessageSquare,
  Check,
  RotateCcw,
  UserCheck,
  FileText,
  GraduationCap,
  Download,
  FileSpreadsheet,
  BarChart3,
  Globe,
  Plus,
  X,
  AlertTriangle,
  Save,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Input,
} from "../components/ui";
import { apiUrl, getAuthHeaders } from "../api/client";
import ThemeToggle from "../components/ThemeToggle";
import SegmentedControl from "../components/arc/segmented-control/segmented-control";
import AnimatedCounter from "../components/arc/animated-counter/animated-counter";
import StatusDot from "../components/arc/status-dot/status-dot";

function formatDate(val) {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getRoleLabel(role) {
  if (role === "CLASS_INCHARGE") return "Class Incharge";
  if (role === "HOD") return "HOD";
  return role || "-";
}

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [adminUser, setAdminUser] = useState(null);
  const [token, setToken] = useState(null);
  const [overview, setOverview] = useState({
    totalStudents: 0,
    totalFaculty: 0,
    pendingFaculty: 0,
    verifiedFaculty: 0,
    rejectedFaculty: 0,
    pendingDomainRequests: 0,
    totalRequests: 0,
    approvedDocuments: 0,
  });
  const [facultyList, setFacultyList] = useState([]);
  const [studentsList, setStudentsList] = useState([]);
  const [domainRequests, setDomainRequests] = useState([]);
  const [domainPolicy, setDomainPolicy] = useState({ allowAll: true, allowedDomains: [], updatedAt: null });
  const [policyAllowAll, setPolicyAllowAll] = useState(true);
  const [policyDomains, setPolicyDomains] = useState([]);
  const [domainInput, setDomainInput] = useState("");
  const [policyDirty, setPolicyDirty] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [domainNoteInputs, setDomainNoteInputs] = useState({});
  const [domainProcessingId, setDomainProcessingId] = useState(null);
  const [recordsReport, setRecordsReport] = useState({
    generatedAt: "",
    summary: { totalApplications: 0, approvedCount: 0, rejectedCount: 0, pendingCount: 0, withHodCount: 0 },
    branchBreakdown: [],
    certificateTypeSummary: {},
    availableBranches: [],
    availableTypes: [],
    records: [],
  });
  const [reportBranch, setReportBranch] = useState("ALL");
  const [reportStatus, setReportStatus] = useState("ALL");
  const [reportType, setReportType] = useState("ALL");
  const [exportingFormat, setExportingFormat] = useState(null);
  const [activeTab, setActiveTab] = useState("pending");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [noteInputs, setNoteInputs] = useState({});
  const [processingId, setProcessingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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
    if (parsed.role !== "ADMIN") {
      navigate("/", { replace: true });
      return;
    }

    setAdminUser(parsed);
    setToken(storedToken);
  }, [navigate]);

  const fetchAll = useCallback(
    async (isManual = false) => {
      if (!token) return;
      if (isManual) setRefreshing(true);
      try {
        const headers = getAuthHeaders(token);
        const [ovRes, facRes, stuRes, polRes, domReqRes] = await Promise.all([
          fetch(apiUrl("/api/admin/overview"), { headers }),
          fetch(apiUrl("/api/admin/faculty"), { headers }),
          fetch(apiUrl("/api/admin/students"), { headers }),
          fetch(apiUrl("/api/admin/domain-policy"), { headers }),
          fetch(apiUrl("/api/admin/domain-requests"), { headers }),
        ]);

        if (ovRes.status === 401 || ovRes.status === 403) {
          handleLogout();
          return;
        }

        if (ovRes.ok) {
          setOverview(await ovRes.json());
        }
        if (facRes.ok) {
          const data = await facRes.json();
          setFacultyList(data.faculty || []);
        }
        if (stuRes.ok) {
          const data = await stuRes.json();
          setStudentsList(data.students || []);
        }
        if (polRes.ok) {
          const pol = await polRes.json();
          setDomainPolicy(pol);
          if (!policyDirty) {
            setPolicyAllowAll(Boolean(pol.allowAll));
            setPolicyDomains(Array.isArray(pol.allowedDomains) ? pol.allowedDomains : []);
          }
        }
        if (domReqRes.ok) {
          const data = await domReqRes.json();
          setDomainRequests(data.requests || []);
        }
      } catch (err) {
        console.error("Failed loading admin data", err);
        if (isManual) toast.error("Failed to refresh admin data");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, handleLogout, policyDirty]
  );

  const fetchRecords = useCallback(async () => {
    if (!token) return;
    try {
      const params = new URLSearchParams();
      if (reportBranch && reportBranch !== "ALL") params.set("branch", reportBranch);
      if (reportStatus && reportStatus !== "ALL") params.set("status", reportStatus);
      if (reportType && reportType !== "ALL") params.set("type", reportType);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await fetch(apiUrl(`/api/admin/records${qs}`), {
        headers: getAuthHeaders(token),
      });
      if (res.ok) {
        setRecordsReport(await res.json());
      }
    } catch (err) {
      console.error("Failed loading records report", err);
    }
  }, [token, reportBranch, reportStatus, reportType]);

  useEffect(() => {
    if (!token || !adminUser) return;
    fetchRecords();
  }, [token, adminUser, fetchRecords]);

  const handleExportRecords = async (format) => {
    if (!token) return;
    try {
      setExportingFormat(format);
      const params = new URLSearchParams({ format });
      if (reportBranch && reportBranch !== "ALL") params.set("branch", reportBranch);
      if (reportStatus && reportStatus !== "ALL") params.set("status", reportStatus);
      if (reportType && reportType !== "ALL") params.set("type", reportType);

      const res = await fetch(apiUrl(`/api/admin/records/export?${params.toString()}`), {
        headers: getAuthHeaders(token),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Failed to export ${format.toUpperCase()}`);
      }

      const blob = await res.blob();
      const today = new Date().toISOString().slice(0, 10);
      const filename = `collegedocs-records-${today}.${format}`;
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      console.error("Export error:", err);
      toast.error(err.message || "Export failed");
    } finally {
      setExportingFormat(null);
    }
  };

  useEffect(() => {
    if (!token || !adminUser) return;
    fetchAll();
    const interval = setInterval(() => {
      fetchAll(false);
      fetchRecords();
    }, 5000);
    return () => clearInterval(interval);
  }, [token, adminUser, fetchAll, fetchRecords]);

  const handleAddDomain = (rawValue) => {
    const source = rawValue !== undefined ? rawValue : domainInput;
    const parts = source
      .split(/[,;\s]+/)
      .map((s) => s.trim().toLowerCase().replace(/^@+/, ""))
      .filter(Boolean);

    if (parts.length === 0) return;

    const domainRegex = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
    const invalid = parts.filter((d) => !domainRegex.test(d));
    if (invalid.length > 0) {
      toast.error(`Invalid domain format: @${invalid[0]} (example: kdkce.edu.in)`);
      return;
    }

    setPolicyDomains((prev) => {
      const merged = [...prev];
      parts.forEach((d) => {
        if (!merged.includes(d)) merged.push(d);
      });
      return merged;
    });
    setPolicyDirty(true);
    if (rawValue === undefined) setDomainInput("");
  };

  const handleRemoveDomain = (domainToRemove) => {
    setPolicyDomains((prev) => prev.filter((d) => d !== domainToRemove));
    setPolicyDirty(true);
  };

  const handleSaveDomainPolicy = async () => {
    if (!token) return;
    if (!policyAllowAll && policyDomains.length === 0) {
      toast.error("Add at least one allowed email domain, or switch to Allow All Domains.");
      return;
    }

    try {
      setSavingPolicy(true);
      const res = await fetch(apiUrl("/api/admin/domain-policy"), {
        method: "PUT",
        headers: getAuthHeaders(token, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          allowAll: policyAllowAll,
          allowedDomains: policyDomains,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Failed to save domain policy");
        return;
      }
      if (data.policy) {
        setDomainPolicy(data.policy);
        setPolicyAllowAll(Boolean(data.policy.allowAll));
        setPolicyDomains(data.policy.allowedDomains || []);
      }
      setPolicyDirty(false);
      toast.success(data.message || "Email domain policy saved");
    } catch (err) {
      console.error(err);
      toast.error("Network error while saving domain policy");
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleVerifyDomainUser = async (userId, targetStatus) => {
    if (!token) return;
    try {
      setDomainProcessingId(`${userId}-${targetStatus}`);
      const note = (domainNoteInputs[userId] || "").trim();
      const res = await fetch(apiUrl(`/api/admin/users/${userId}/verify`), {
        method: "PATCH",
        headers: getAuthHeaders(token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ status: targetStatus, note: note || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Failed to update verification status");
        return;
      }
      if (targetStatus === "APPROVED") {
        toast.success("Account & email domain verified — user notified by email");
      } else if (targetStatus === "REJECTED") {
        toast.error("Registration verification declined");
      } else {
        toast.info("Moved back to pending review");
      }
      setDomainNoteInputs((prev) => ({ ...prev, [userId]: "" }));
      await fetchAll(false);
    } catch (err) {
      console.error(err);
      toast.error("Network error while updating status");
    } finally {
      setDomainProcessingId(null);
    }
  };

  const handleVerify = async (facultyId, targetStatus) => {
    if (!token) return;
    try {
      setProcessingId(`${facultyId}-${targetStatus}`);
      const note = (noteInputs[facultyId] || "").trim();
      const res = await fetch(apiUrl(`/api/admin/faculty/${facultyId}/verify`), {
        method: "PATCH",
        headers: getAuthHeaders(token, { "Content-Type": "application/json" }),
        body: JSON.stringify({ status: targetStatus, note: note || null }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Failed to update verification status");
        return;
      }

      if (targetStatus === "APPROVED") {
        toast.success("Faculty verified & notified by email");
      } else if (targetStatus === "REJECTED") {
        toast.error("Faculty verification declined");
      } else {
        toast.info("Moved back to pending review");
      }

      setNoteInputs((prev) => ({ ...prev, [facultyId]: "" }));
      await fetchAll(false);
    } catch (err) {
      console.error(err);
      toast.error("Network error while updating status");
    } finally {
      setProcessingId(null);
    }
  };

  if (!adminUser || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-6">
        <div className="mx-auto max-w-7xl animate-pulse space-y-6">
          <div className="h-16 rounded-2xl bg-white/80 border border-gray-200" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-28 rounded-2xl bg-white/80 border border-gray-200" />
            ))}
          </div>
          <div className="h-[460px] rounded-2xl bg-white/80 border border-gray-200" />
        </div>
      </div>
    );
  }

  const pendingFaculty = facultyList.filter(
    (f) => (f.verificationStatus || "APPROVED") === "PENDING"
  );
  const verifiedFaculty = facultyList.filter(
    (f) => (f.verificationStatus || "APPROVED") === "APPROVED"
  );
  const rejectedFaculty = facultyList.filter(
    (f) => (f.verificationStatus || "APPROVED") === "REJECTED"
  );

  const filterFaculty = (list) => {
    const q = searchQuery.trim().toLowerCase();
    return list.filter((f) => {
      const matchesRole = roleFilter === "ALL" || f.role === roleFilter;
      const matchesQuery =
        !q ||
        (f.name || "").toLowerCase().includes(q) ||
        (f.email || "").toLowerCase().includes(q) ||
        (f.employeeId || "").toLowerCase().includes(q) ||
        (f.branch || "").toLowerCase().includes(q) ||
        (f.section || "").toLowerCase().includes(q);
      return matchesRole && matchesQuery;
    });
  };

  const filteredStudents = studentsList.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    return (
      !q ||
      (s.name || "").toLowerCase().includes(q) ||
      (s.email || "").toLowerCase().includes(q) ||
      (s.collegeId || "").toLowerCase().includes(q) ||
      (s.rollNumber || "").toLowerCase().includes(q) ||
      (s.branch || "").toLowerCase().includes(q) ||
      (s.course || "").toLowerCase().includes(q)
    );
  });

  const activeFacultyList =
    activeTab === "pending"
      ? filterFaculty(pendingFaculty)
      : activeTab === "verified"
      ? filterFaculty(verifiedFaculty)
      : filterFaculty(rejectedFaculty);

  const getVerificationBadge = (status) => {
    const s = status || "APPROVED";
    if (s === "PENDING") {
      return (
        <Badge
          variant="outline"
          className="border-yellow-200 bg-yellow-50 text-yellow-700 px-3 py-1"
        >
          <Clock className="mr-1.5 h-3 w-3" /> Pending Verification
        </Badge>
      );
    }
    if (s === "REJECTED") {
      return (
        <Badge
          variant="outline"
          className="border-red-200 bg-red-50 text-red-700 px-3 py-1"
        >
          <XCircle className="mr-1.5 h-3 w-3" /> Rejected
        </Badge>
      );
    }
    return (
      <Badge
        variant="outline"
        className="border-green-200 bg-green-50 text-green-700 px-3 py-1"
      >
        <ShieldCheck className="mr-1.5 h-3 w-3" /> Verified
      </Badge>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      {/* Sticky Frosted Header */}
      <header className="border-b border-gray-200/80 bg-white/85 backdrop-blur-md sticky top-0 z-40 shadow-xs animate-fade-in">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <img
                src="/collegedocs-logo.png"
                alt="CollegeDocs Logo"
                className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-gray-900 leading-tight truncate">
                  CollegeDocs
                </h1>
                <p className="text-[11px] font-medium text-blue-600 truncate">
                  Admin Portal
                  <span className="hidden sm:inline"> • KDKCE Nagpur</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4 shrink-0">
              <ThemeToggle />
              <Badge
                variant="outline"
                className="hidden lg:inline-flex border-indigo-200 bg-indigo-50 text-indigo-700 px-3 py-1"
              >
                <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                Administrator
              </Badge>
              <div className="hidden md:flex items-center rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
                <StatusDot status="online" label="Auto-sync active" size="sm" />
              </div>
              <div className="hidden sm:flex flex-col items-end text-right">
                <span className="text-sm font-semibold text-gray-900 leading-tight">
                  {adminUser.name || "Administrator"}
                </span>
                <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">
                  ADMIN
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

      <main className="mx-auto max-w-7xl px-4 py-5 sm:py-8 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        {/* Compact Admin Header Banner */}
        <Card className="overflow-hidden rounded-2xl border-0 banner-pattern text-white shadow-sm animate-fade-up">
          <CardContent className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-100">
                <UserCheck className="h-4 w-4 shrink-0" />
                Faculty & HOD Verification Console
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                Verify Institutional Faculty Accounts
              </h2>
              <p className="text-sm text-blue-100 max-w-2xl">
                Review newly registered Class Incharges and HODs before granting them permission to approve student certificates. Verified accounts are notified automatically by email.
              </p>
            </div>
            <div className="shrink-0 flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchAll(true)}
                disabled={refreshing}
                className="rounded-xl bg-white/15 border-white/30 text-white hover:bg-white/25 hover:text-white"
              >
                <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 4 KPI Summary Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="relative overflow-hidden rounded-2xl border-yellow-100 bg-white card-hover animate-fade-up stagger-1">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Pending Verification
                </p>
                <h3 className="text-3xl font-bold text-yellow-600">
                  <AnimatedCounter value={overview.pendingFaculty} />
                </h3>
                <p className="text-[11px] text-gray-500">Awaiting Admin check</p>
              </div>
              <div className="rounded-2xl bg-yellow-50 border border-yellow-100 p-3 text-yellow-600">
                <Clock className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="h-1 w-full bg-yellow-400" />
          </Card>

          <Card className="relative overflow-hidden rounded-2xl border-green-100 bg-white card-hover animate-fade-up stagger-2">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Verified Faculty
                </p>
                <h3 className="text-3xl font-bold text-green-600">
                  <AnimatedCounter value={overview.verifiedFaculty} />
                </h3>
                <p className="text-[11px] text-green-600 font-medium">Can approve requests</p>
              </div>
              <div className="rounded-2xl bg-green-50 border border-green-100 p-3 text-green-600">
                <ShieldCheck className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="h-1 w-full bg-green-500" />
          </Card>

          <Card className="relative overflow-hidden rounded-2xl border-red-100 bg-white card-hover animate-fade-up stagger-3">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Rejected Accounts
                </p>
                <h3 className="text-3xl font-bold text-red-600">
                  <AnimatedCounter value={overview.rejectedFaculty} />
                </h3>
                <p className="text-[11px] text-gray-500">Access blocked</p>
              </div>
              <div className="rounded-2xl bg-red-50 border border-red-100 p-3 text-red-600">
                <XCircle className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="h-1 w-full bg-red-500" />
          </Card>

          <Card className="relative overflow-hidden rounded-2xl border-blue-100 bg-white card-hover animate-fade-up stagger-4">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Students / Issued
                </p>
                <h3 className="text-3xl font-bold text-blue-600 flex items-baseline gap-1">
                  <AnimatedCounter value={overview.totalStudents} />
                  <span className="text-base font-medium text-gray-400">
                    / <AnimatedCounter value={overview.approvedDocuments} />
                  </span>
                </h3>
                <p className="text-[11px] text-blue-600 font-medium">
                  {overview.totalRequests} total requests
                </p>
              </div>
              <div className="rounded-2xl bg-blue-50 border border-blue-100 p-3 text-blue-600">
                <FileText className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="h-1 w-full bg-gradient-to-r from-blue-500 to-indigo-500" />
          </Card>
        </div>

        {/* Navigation Tabs + Toolbar */}
        <div className="space-y-4 animate-fade-up stagger-3">
          <div className="flex flex-col gap-3">
            <div className="w-full overflow-hidden">
              <SegmentedControl
                bordered
                tone="accent"
                label="Admin Dashboard Sections"
                value={activeTab}
                onValueChange={setActiveTab}
                className="rounded-xl max-w-full"
                options={[
                  { id: "pending", label: "Pending Queue", count: pendingFaculty.length },
                  {
                    id: "domains",
                    label: "Domains",
                    count:
                      overview.pendingDomainRequests ??
                      domainRequests.filter((d) => (d.verificationStatus || "APPROVED") === "PENDING").length,
                  },
                  { id: "verified", label: "Verified Faculty", count: verifiedFaculty.length },
                  { id: "rejected", label: "Rejected", count: rejectedFaculty.length },
                  { id: "students", label: "Students", count: studentsList.length },
                  { id: "records", label: "Records", count: overview.totalRequests },
                ].map((tab) => ({
                  value: tab.id,
                  label: tab.label,
                  accessory: (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        (tab.id === "pending" || tab.id === "domains") && tab.count > 0
                          ? "bg-yellow-100 text-yellow-700"
                          : activeTab === tab.id
                          ? "bg-blue-50 text-blue-600"
                          : "bg-gray-200/80 text-gray-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  ),
                }))}
              />
            </div>

            {activeTab !== "records" && activeTab !== "domains" && (
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 sm:max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      activeTab === "students"
                        ? "Search student, ID, branch..."
                        : "Search name, email, Employee ID..."
                    }
                    className="w-full h-9 pl-9 pr-3 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition"
                  />
                </div>
                {activeTab !== "students" && (
                  <SegmentedControl
                    bordered
                    size="sm"
                    tone="accent"
                    label="Filter Faculty Role"
                    value={roleFilter}
                    onValueChange={setRoleFilter}
                    options={[
                      { value: "ALL", label: "All" },
                      { value: "CLASS_INCHARGE", label: "Class Incharge" },
                      { value: "HOD", label: "HOD" },
                    ]}
                  />
                )}
              </div>
            )}
          </div>

          {/* FACULTY VERIFICATION TABS */}
          {activeTab !== "students" && activeTab !== "records" && activeTab !== "domains" && (
            <div key={`tab-${activeTab}`} className="space-y-4 animate-tab-enter">
              {activeFacultyList.length === 0 ? (
                <Card className="border-dashed border-2 border-gray-200 bg-white rounded-2xl">
                  <CardContent className="py-14 text-center">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-100">
                      {activeTab === "pending" ? (
                        <CheckCircle className="h-6 w-6" />
                      ) : (
                        <Users className="h-6 w-6" />
                      )}
                    </div>
                    <h3 className="text-base font-bold text-gray-900 mb-1">
                      {activeTab === "pending"
                        ? "No Pending Verifications"
                        : activeTab === "verified"
                        ? "No Verified Faculty Found"
                        : "No Rejected Faculty Accounts"}
                    </h3>
                    <p className="text-xs text-gray-500 max-w-sm mx-auto">
                      {activeTab === "pending"
                        ? "All newly registered Class Incharges and HODs have been reviewed."
                        : "Try clearing your search or role filter."}
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {activeFacultyList.map((fac, idx) => {
                    const status = fac.verificationStatus || "APPROVED";
                    const isApproving = processingId === `${fac.id}-APPROVED`;
                    const isRejecting = processingId === `${fac.id}-REJECTED`;
                    const isResetting = processingId === `${fac.id}-PENDING`;

                    return (
                      <Card
                        key={fac.id}
                        className="rounded-2xl border border-gray-200 bg-white card-hover animate-fade-up"
                        style={{ animationDelay: `${Math.min(idx * 45, 220)}ms` }}
                      >
                        <CardContent className="p-4 sm:p-6 space-y-4 sm:space-y-5">
                          {/* Top row: identity + badges */}
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                            <div className="flex items-start gap-3 sm:gap-4 min-w-0">
                              <div className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-lg font-bold text-white shadow-xs">
                                {(fac.name || "F").charAt(0).toUpperCase()}
                              </div>
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="text-base font-bold text-gray-900">
                                    {fac.name || "Unnamed Faculty"}
                                  </h3>
                                  <Badge
                                    variant="outline"
                                    className="border-blue-200 bg-blue-50 text-blue-700 text-[11px]"
                                  >
                                    {getRoleLabel(fac.role)}
                                  </Badge>
                                </div>
                                <p className="text-xs text-gray-600 flex items-center gap-1.5 break-all">
                                  <Mail className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                                  {fac.email}
                                </p>
                              </div>
                            </div>
                            <div className="shrink-0">{getVerificationBadge(status)}</div>
                          </div>

                          {/* Institutional Verification Details Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-gray-50/70 border border-gray-100 rounded-xl p-4 text-xs">
                            <div className="space-y-1">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                                <Hash className="h-3 w-3" /> Employee ID
                              </span>
                              <p className="font-semibold text-gray-900 font-mono">
                                {fac.employeeId || "Not provided"}
                              </p>
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                                <Building className="h-3 w-3" /> Department / Branch
                              </span>
                              <p className="font-semibold text-gray-900 leading-snug">
                                {fac.branch || "Not provided"}
                              </p>
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                                Section Assigned
                              </span>
                              <p className="font-semibold text-gray-900">
                                {fac.role === "HOD"
                                  ? "All Sections (Department)"
                                  : fac.section
                                  ? `Section ${fac.section}`
                                  : "Not provided"}
                              </p>
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                                <Calendar className="h-3 w-3" /> Registered On
                              </span>
                              <p className="font-semibold text-gray-900">
                                {formatDate(fac.createdAt)}
                              </p>
                            </div>
                          </div>

                          {fac.verificationNote && (
                            <div className="rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700">
                              <strong className="text-gray-900">Last Admin Remark:</strong>{" "}
                              {fac.verificationNote}
                            </div>
                          )}

                          {/* Verification Controls */}
                          <div className="pt-3 border-t border-gray-100 flex flex-col md:flex-row md:items-center gap-3">
                            <div className="relative flex-1">
                              <MessageSquare className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                              <input
                                type="text"
                                value={noteInputs[fac.id] || ""}
                                onChange={(e) =>
                                  setNoteInputs((prev) => ({
                                    ...prev,
                                    [fac.id]: e.target.value,
                                  }))
                                }
                                placeholder="Optional verification remark or rejection reason..."
                                className="w-full h-9 pl-9 pr-3 rounded-xl border border-gray-200 text-xs bg-gray-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition"
                              />
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {status !== "APPROVED" && (
                                <Button
                                  disabled={isApproving || isRejecting || isResetting}
                                  onClick={() => handleVerify(fac.id, "APPROVED")}
                                  className="bg-green-600 hover:bg-green-700 text-white rounded-xl h-9 px-4 text-xs font-semibold shadow-xs transition-all active:scale-[0.98]"
                                >
                                  {isApproving ? (
                                    <span className="mr-1.5 inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                  ) : (
                                    <Check className="mr-1.5 h-3.5 w-3.5" />
                                  )}
                                  Verify & Approve
                                </Button>
                              )}

                              {status !== "REJECTED" && (
                                <Button
                                  variant="outline"
                                  disabled={isApproving || isRejecting || isResetting}
                                  onClick={() => handleVerify(fac.id, "REJECTED")}
                                  className="bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-red-200 rounded-xl h-9 px-4 text-xs font-semibold transition-all active:scale-[0.98]"
                                >
                                  {isRejecting ? (
                                    <span className="mr-1.5 inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-red-600 border-t-transparent" />
                                  ) : (
                                    <XCircle className="mr-1.5 h-3.5 w-3.5" />
                                  )}
                                  {status === "APPROVED" ? "Revoke Access" : "Reject"}
                                </Button>
                              )}

                              {status !== "PENDING" && (
                                <Button
                                  variant="ghost"
                                  disabled={isApproving || isRejecting || isResetting}
                                  onClick={() => handleVerify(fac.id, "PENDING")}
                                  className="rounded-xl h-9 px-3 text-xs text-gray-600 hover:bg-gray-100"
                                >
                                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                  Move to Pending
                                </Button>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* RECORDS & REPORTS TAB */}
          {activeTab === "records" && (
            <div key="tab-records" className="space-y-6 animate-tab-enter">
              {/* Filter & Multi-Format Export Toolbar */}
              <Card className="rounded-2xl border border-gray-200 bg-white">
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                        <BarChart3 className="h-5 w-5 text-blue-600" />
                        Overall Certificate Records & Export
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Branch-wise totals, certificate types, approval status, dates, times, and reference IDs.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={Boolean(exportingFormat)}
                        onClick={() => handleExportRecords("pdf")}
                        className="flex-1 sm:flex-none bg-red-600 hover:bg-red-700 text-white rounded-xl h-9 px-3.5 sm:px-4 text-xs font-semibold"
                      >
                        {exportingFormat === "pdf" ? (
                          <span className="mr-1.5 inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        ) : (
                          <Download className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Export PDF
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={Boolean(exportingFormat)}
                        onClick={() => handleExportRecords("xlsx")}
                        className="flex-1 sm:flex-none bg-green-600 hover:bg-green-700 text-white rounded-xl h-9 px-3.5 sm:px-4 text-xs font-semibold"
                      >
                        {exportingFormat === "xlsx" ? (
                          <span className="mr-1.5 inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        ) : (
                          <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Export Excel (.xlsx)
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={Boolean(exportingFormat)}
                        onClick={() => handleExportRecords("csv")}
                        className="flex-1 sm:flex-none border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-xl h-9 px-3.5 sm:px-4 text-xs font-semibold"
                      >
                        {exportingFormat === "csv" ? (
                          <span className="mr-1.5 inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                        ) : (
                          <FileText className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Export CSV
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-gray-100">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                        Filter by Branch
                      </label>
                      <select
                        value={reportBranch}
                        onChange={(e) => setReportBranch(e.target.value)}
                        className="w-full h-9 rounded-lg border border-gray-200 px-3 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                      >
                        <option value="ALL">All Branches</option>
                        {(recordsReport.availableBranches || []).map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                        Certificate Type
                      </label>
                      <select
                        value={reportType}
                        onChange={(e) => setReportType(e.target.value)}
                        className="w-full h-9 rounded-lg border border-gray-200 px-3 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                      >
                        <option value="ALL">All Certificates</option>
                        {(recordsReport.availableTypes || []).map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1">
                        Application Status
                      </label>
                      <select
                        value={reportStatus}
                        onChange={(e) => setReportStatus(e.target.value)}
                        className="w-full h-9 rounded-lg border border-gray-200 px-3 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="HOD_APPROVED">Approved</option>
                        <option value="REJECTED">Rejected</option>
                        <option value="CLASS_INCHARGE_APPROVED">With HOD</option>
                        <option value="PENDING">Pending (CI)</option>
                      </select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Filtered Summary + Certificate Type Breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: "Total Applied", val: recordsReport.summary?.totalApplications || 0, color: "text-blue-600" },
                  { label: "Approved", val: recordsReport.summary?.approvedCount || 0, color: "text-green-600" },
                  { label: "Rejected", val: recordsReport.summary?.rejectedCount || 0, color: "text-red-600" },
                  { label: "With HOD", val: recordsReport.summary?.withHodCount || 0, color: "text-indigo-600" },
                  { label: "Pending (CI)", val: recordsReport.summary?.pendingCount || 0, color: "text-yellow-600" },
                ].map((s, idx) => (
                  <Card
                    key={s.label}
                    className={`rounded-xl border border-gray-200 bg-white text-center p-3.5 sm:p-4 ${
                      idx === 4 ? "col-span-2 sm:col-span-1" : ""
                    }`}
                  >
                    <div className={`text-xl sm:text-2xl font-bold ${s.color}`}>{s.val}</div>
                    <div className="text-[11px] text-gray-500 mt-0.5">{s.label}</div>
                  </Card>
                ))}
              </div>

              {/* Branch-wise Summary Table */}
              <Card className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
                <CardHeader className="border-b border-gray-100 pb-4">
                  <CardTitle className="text-base font-bold text-gray-900">
                    Branch-wise Certificate Summary
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Total applications, approvals, rejections, and certificate types grouped by branch
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {(recordsReport.branchBreakdown || []).length === 0 ? (
                    <div className="py-10 text-center text-sm text-gray-500">
                      No branch records match the selected filters.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                          <tr>
                            <th className="px-5 py-3">Branch / Department</th>
                            <th className="px-4 py-3 text-center">Total</th>
                            <th className="px-4 py-3 text-center">Approved</th>
                            <th className="px-4 py-3 text-center">Rejected</th>
                            <th className="px-4 py-3 text-center">With HOD</th>
                            <th className="px-4 py-3 text-center">Pending</th>
                            <th className="px-5 py-3">By Certificate Type</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-xs">
                          {recordsReport.branchBreakdown.map((b) => (
                            <tr key={b.branch} className="hover:bg-blue-50/30 transition-colors">
                              <td className="px-5 py-3 font-semibold text-gray-900">{b.branch}</td>
                              <td className="px-4 py-3 text-center font-bold text-gray-800">{b.total}</td>
                              <td className="px-4 py-3 text-center font-bold text-green-600">{b.approved}</td>
                              <td className="px-4 py-3 text-center font-bold text-red-600">{b.rejected}</td>
                              <td className="px-4 py-3 text-center font-semibold text-blue-600">{b.withHod}</td>
                              <td className="px-4 py-3 text-center font-semibold text-yellow-600">{b.pending}</td>
                              <td className="px-5 py-3">
                                <div className="flex flex-wrap gap-1.5">
                                  {Object.entries(b.byType || {}).map(([type, count]) => (
                                    <span
                                      key={type}
                                      className="rounded-md bg-blue-50 border border-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-700"
                                    >
                                      {type}: {count}
                                    </span>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Detailed Application Log */}
              <Card className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
                <CardHeader className="border-b border-gray-100 pb-4">
                  <CardTitle className="text-base font-bold text-gray-900">
                    Detailed Application Log ({(recordsReport.records || []).length})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Last updated: {recordsReport.generatedAt || "-"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {(recordsReport.records || []).length === 0 ? (
                    <div className="py-10 text-center text-sm text-gray-500">
                      No application records match the selected filters.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                          <tr>
                            <th className="px-4 py-3">Ref ID</th>
                            <th className="px-4 py-3">Date & Time</th>
                            <th className="px-4 py-3">Student</th>
                            <th className="px-4 py-3">Branch & Sec</th>
                            <th className="px-4 py-3">Certificate</th>
                            <th className="px-4 py-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-xs">
                          {recordsReport.records.map((r) => (
                            <tr key={r.id} className="hover:bg-blue-50/30 transition-colors">
                              <td className="px-4 py-3 font-mono font-semibold text-gray-800 whitespace-nowrap">
                                {r.refId}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <div className="font-medium text-gray-800">{r.createdDate}</div>
                                <div className="text-[11px] text-gray-500">{r.createdTime}</div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-semibold text-gray-900">{r.studentName}</div>
                                <div className="text-[11px] text-gray-500">{r.studentEmail}</div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-medium text-gray-800">{r.branch}</div>
                                <div className="text-[11px] text-gray-500">
                                  Section {r.section} • {r.semester}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-medium text-gray-800">
                                {r.documentType}
                              </td>
                              <td className="px-4 py-3">
                                <Badge
                                  variant="outline"
                                  className={
                                    r.status === "HOD_APPROVED"
                                      ? "border-green-200 bg-green-50 text-green-700"
                                      : r.status === "REJECTED"
                                      ? "border-red-200 bg-red-50 text-red-700"
                                      : r.status === "CLASS_INCHARGE_APPROVED"
                                      ? "border-blue-200 bg-blue-50 text-blue-700"
                                      : "border-yellow-200 bg-yellow-50 text-yellow-700"
                                  }
                                >
                                  {r.status === "HOD_APPROVED"
                                    ? "Approved"
                                    : r.status === "REJECTED"
                                    ? "Rejected"
                                    : r.status === "CLASS_INCHARGE_APPROVED"
                                    ? "With HOD"
                                    : "Pending"}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* EMAIL DOMAIN POLICY & UNVERIFIED DOMAIN REQUESTS TAB */}
          {activeTab === "domains" && (
            <div key="tab-domains" className="space-y-6 animate-tab-enter">
              {/* Policy Configuration Card */}
              <Card className="rounded-2xl border border-gray-200 bg-white">
                <CardHeader className="border-b border-gray-100 pb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <CardTitle className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <Globe className="h-5 w-5 text-blue-600" />
                        Allowed Email Domain Policy
                      </CardTitle>
                      <CardDescription className="text-xs mt-1">
                        Choose whether anyone can register or restrict registration to specific email domains (e.g., @kdkce.edu.in, @gmail.com).
                      </CardDescription>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        domainPolicy.allowAll
                          ? "border-green-200 bg-green-50 text-green-700 px-3 py-1"
                          : "border-blue-200 bg-blue-50 text-blue-700 px-3 py-1"
                      }
                    >
                      {domainPolicy.allowAll
                        ? "All Domains Allowed"
                        : `Restricted (${(domainPolicy.allowedDomains || []).length} domain${(domainPolicy.allowedDomains || []).length === 1 ? "" : "s"})`}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-5">
                  <div className="max-w-md">
                    <SegmentedControl
                      fullWidth
                      bordered
                      tone="accent"
                      label="Email Domain Policy Mode"
                      value={policyAllowAll ? "all" : "restricted"}
                      onValueChange={(mode) => {
                        setPolicyAllowAll(mode === "all");
                        setPolicyDirty(true);
                      }}
                      options={[
                        { value: "all", label: "Allow All Domains" },
                        { value: "restricted", label: "Specific Domains Only" },
                      ]}
                    />
                  </div>

                  {policyAllowAll ? (
                    <div className="rounded-xl border border-green-200 bg-green-50/70 px-4 py-3 text-xs text-green-800">
                      Registration is currently <strong>open to every email domain</strong>. Switch to <strong>Specific Domains Only</strong> to require verification for other domains.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <Input
                          value={domainInput}
                          onChange={(e) => setDomainInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddDomain();
                            }
                          }}
                          placeholder="Enter domain (e.g., @kdkce.edu.in or gmail.com)"
                          className="h-10 rounded-xl flex-1"
                        />
                        <Button
                          type="button"
                          onClick={() => handleAddDomain()}
                          className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl h-10 px-4 text-xs font-semibold shrink-0"
                        >
                          <Plus className="mr-1.5 h-3.5 w-3.5" />
                          Add Domain
                        </Button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-medium text-gray-500">Quick add:</span>
                        {["gmail.com", "kdkce.edu.in"].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => handleAddDomain(preset)}
                            disabled={policyDomains.includes(preset)}
                            className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 disabled:opacity-45 disabled:cursor-not-allowed transition cursor-pointer"
                          >
                            + @{preset}
                          </button>
                        ))}
                      </div>

                      <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 min-h-[72px]">
                        {policyDomains.length === 0 ? (
                          <p className="text-xs text-gray-500">
                            No allowed domains added yet. Add at least one domain above (or paste comma-separated domains).
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {policyDomains.map((domain) => (
                              <span
                                key={domain}
                                className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700"
                              >
                                @{domain}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDomain(domain)}
                                  className="rounded-full p-0.5 hover:bg-blue-200/70 transition cursor-pointer"
                                  aria-label={`Remove @${domain}`}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-start gap-2.5 rounded-xl border border-yellow-200 bg-yellow-50/70 px-4 py-3 text-xs text-yellow-800">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-yellow-600" />
                        <span>
                          Users registering with an email domain <strong>not listed above</strong> will be queued below for Admin review, emailed to contact the Admin or College Department, and shown a verification notice on their dashboard until approved.
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
                    <span className="text-[11px] text-gray-500">
                      {policyDirty
                        ? "You have unsaved changes."
                        : domainPolicy.updatedAt
                        ? `Last updated ${formatDate(domainPolicy.updatedAt)}`
                        : "Using default open policy."}
                    </span>
                    <Button
                      type="button"
                      variant="primary"
                      loading={savingPolicy}
                      onClick={handleSaveDomainPolicy}
                      className="rounded-xl h-10 px-5 text-xs font-semibold"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Policy
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Unverified Domain Requests Queue */}
              <Card className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
                <CardHeader className="border-b border-gray-100 pb-4">
                  <CardTitle className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-yellow-600" />
                    Unverified Domain Registration Requests
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Review accounts that registered with an email domain outside your allowed list.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-5">
                  {domainRequests.length === 0 ? (
                    <div className="py-10 text-center">
                      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-green-50 text-green-600 border border-green-100">
                        <CheckCircle className="h-6 w-6" />
                      </div>
                      <p className="text-sm font-semibold text-gray-900">No Unverified Domain Requests</p>
                      <p className="text-xs text-gray-500 mt-1">
                        When someone registers from a restricted email domain, their request will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {domainRequests.map((reqUser) => {
                        const status = reqUser.verificationStatus || "PENDING";
                        const isApproving = domainProcessingId === `${reqUser.id}-APPROVED`;
                        const isRejecting = domainProcessingId === `${reqUser.id}-REJECTED`;
                        const isResetting = domainProcessingId === `${reqUser.id}-PENDING`;
                        const roleLabel =
                          reqUser.role === "CLASS_INCHARGE"
                            ? "Class Incharge"
                            : reqUser.role === "HOD"
                            ? "HOD"
                            : "Student";

                        return (
                          <div
                            key={reqUser.id}
                            className="rounded-xl border border-gray-200 bg-gray-50/40 p-4 space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-bold text-gray-900">
                                    {reqUser.name || "Applicant"}
                                  </span>
                                  <Badge variant="outline" className="text-[11px] border-indigo-200 bg-indigo-50 text-indigo-700">
                                    {roleLabel}
                                  </Badge>
                                  <Badge variant="outline" className="text-[11px] border-orange-200 bg-orange-50 text-orange-700 font-mono">
                                    @{reqUser.emailDomain || "unknown"}
                                  </Badge>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                                  <span className="inline-flex items-center gap-1">
                                    <Mail className="h-3.5 w-3.5 text-gray-400" />
                                    {reqUser.email}
                                  </span>
                                  {reqUser.branch && (
                                    <span className="inline-flex items-center gap-1">
                                      <Building className="h-3.5 w-3.5 text-gray-400" />
                                      {reqUser.branch}
                                      {reqUser.section ? ` (${reqUser.section})` : ""}
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="h-3.5 w-3.5 text-gray-400" />
                                    {formatDate(reqUser.createdAt)}
                                  </span>
                                </div>
                              </div>
                              {getVerificationBadge(status)}
                            </div>

                            {reqUser.verificationNote && (
                              <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-700">
                                <strong>Note:</strong> {reqUser.verificationNote}
                              </div>
                            )}

                            <div className="flex flex-col md:flex-row md:items-center gap-2.5 pt-2 border-t border-gray-200/70">
                              <input
                                type="text"
                                value={domainNoteInputs[reqUser.id] || ""}
                                onChange={(e) =>
                                  setDomainNoteInputs((prev) => ({
                                    ...prev,
                                    [reqUser.id]: e.target.value,
                                  }))
                                }
                                placeholder="Optional admin remark (included in email)..."
                                className="flex-1 h-9 px-3 rounded-xl border border-gray-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                              />
                              <div className="flex flex-wrap gap-2 shrink-0">
                                {status !== "APPROVED" && (
                                  <Button
                                    size="sm"
                                    disabled={isApproving || isRejecting || isResetting}
                                    onClick={() => handleVerifyDomainUser(reqUser.id, "APPROVED")}
                                    className="bg-green-600 hover:bg-green-700 text-white rounded-xl h-9 px-4 text-xs font-semibold"
                                  >
                                    <Check className="mr-1.5 h-3.5 w-3.5" />
                                    {isApproving ? "Approving..." : "Verify & Approve"}
                                  </Button>
                                )}
                                {status !== "REJECTED" && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={isApproving || isRejecting || isResetting}
                                    onClick={() => handleVerifyDomainUser(reqUser.id, "REJECTED")}
                                    className="bg-red-50 text-red-600 hover:bg-red-100 border-red-200 rounded-xl h-9 px-4 text-xs font-semibold"
                                  >
                                    <XCircle className="mr-1.5 h-3.5 w-3.5" />
                                    {isRejecting ? "Rejecting..." : "Reject"}
                                  </Button>
                                )}
                                {status !== "PENDING" && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={isApproving || isRejecting || isResetting}
                                    onClick={() => handleVerifyDomainUser(reqUser.id, "PENDING")}
                                    className="rounded-xl h-9 px-3 text-xs text-gray-600 hover:bg-gray-100"
                                  >
                                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                    Pending
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* STUDENTS DIRECTORY TAB */}
          {activeTab === "students" && (
            <div key="tab-students" className="animate-tab-enter">
              <Card className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
                <CardHeader className="border-b border-gray-100 pb-4">
                  <CardTitle className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <GraduationCap className="h-5 w-5 text-blue-600" />
                    Registered Students
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Directory of all student accounts registered on CollegeDocs
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {filteredStudents.length === 0 ? (
                    <div className="py-12 text-center text-sm text-gray-500">
                      No matching student records found.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                          <tr>
                            <th className="px-5 py-3.5">Student</th>
                            <th className="px-5 py-3.5">College ID / Roll</th>
                            <th className="px-5 py-3.5">Course & Year</th>
                            <th className="px-5 py-3.5">Branch & Section</th>
                            <th className="px-5 py-3.5">Status</th>
                            <th className="px-5 py-3.5">Joined</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {filteredStudents.map((s) => (
                            <tr key={s.id} className="hover:bg-blue-50/30 transition-colors">
                              <td className="px-5 py-3.5">
                                <div className="font-semibold text-gray-900">{s.name || "-"}</div>
                                <div className="text-xs text-gray-500">{s.email}</div>
                              </td>
                              <td className="px-5 py-3.5 text-xs">
                                <div className="font-mono font-semibold text-gray-800">
                                  {s.collegeId || "-"}
                                </div>
                                <div className="text-gray-500">Roll: {s.rollNumber || "-"}</div>
                              </td>
                              <td className="px-5 py-3.5 text-xs">
                                <div className="font-medium text-gray-800">{s.course || "-"}</div>
                                <div className="text-gray-500">{s.yearOfStudy || "-"}</div>
                              </td>
                              <td className="px-5 py-3.5 text-xs">
                                <div className="font-medium text-gray-800">{s.branch || "-"}</div>
                                <div className="text-gray-500">
                                  {s.section ? `Section ${s.section}` : "-"}
                                </div>
                              </td>
                              <td className="px-5 py-3.5 text-xs">
                                {s.domainUnverified ? (
                                  getVerificationBadge(s.verificationStatus)
                                ) : (
                                  <Badge
                                    variant="outline"
                                    className="border-green-200 bg-green-50 text-green-700 px-2.5 py-0.5"
                                  >
                                    Verified
                                  </Badge>
                                )}
                              </td>
                              <td className="px-5 py-3.5 text-xs text-gray-500">
                                {formatDate(s.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
