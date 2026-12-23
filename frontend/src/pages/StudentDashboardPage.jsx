import React, { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  CheckCircle,
  Clock,
  Download,
  FileText,
  Plus,
  XCircle,
  Hash,
  BookOpen,
  Milestone,
  Building,
  AlertCircle,
  AlertTriangle,
  Send,
  ShieldCheck,
  Award,
  Check,
  Search,
  LogOut,
  Pencil,
  Calendar,
  Layers,
  GraduationCap,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
  Label,
  Textarea,
} from "../components/ui";
import { apiUrl, getAuthHeaders } from "../api/client";
import ThemeToggle from "../components/ThemeToggle";
import SegmentedControl from "../components/arc/segmented-control/segmented-control";
import AnimatedCounter from "../components/arc/animated-counter/animated-counter";
import StatusDot from "../components/arc/status-dot/status-dot";

const emptyFormData = {
  documentType: "",
  customDocumentName: "",
  purpose: "",
  additionalDetails: "",
  academicSession: "",
  semester: "",
};

const academicSessions = Array.from({ length: 5 }, (_, index) => {
  const startYear = new Date().getFullYear() + index;
  return `${startYear}-${startYear + 1}`;
});

const engineeringCourses = ["B.Tech", "B.E", "M.Tech"];

function formatDate(val) {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export default function StudentDashboardPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("requests");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editData, setEditData] = useState({ name: "", email: "" });
  const [formData, setFormData] = useState(emptyFormData);
  const [creating, setCreating] = useState(false);
  const [isCustomSession, setIsCustomSession] = useState(false);
  const [customSessionVal, setCustomSessionVal] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);
  const previousStatusesRef = useRef({});

  const handleDownloadCertificate = async (request) => {
    if (!token) return;
    const rawName = request.certificateId || `CollegeDocs-${String(request.id).slice(0, 8)}`;
    const safeName = rawName.replace(/[^A-Za-z0-9._-]/g, "_");
    const filename = safeName.toLowerCase().endsWith(".pdf") ? safeName : `${safeName}.pdf`;

    try {
      setDownloadingId(request.id);
      const res = await fetch(apiUrl(`/api/requests/${request.id}/download`), {
        headers: getAuthHeaders(token),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Failed to download certificate");
      }
      const blob = await res.blob();
      const pdfBlob = new Blob([blob], { type: "application/pdf" });
      const blobUrl = window.URL.createObjectURL(pdfBlob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      console.error("Certificate download error:", err);
      toast.error(err.message || "Could not download certificate PDF");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleLogout = useCallback(() => {
    sessionStorage.clear();
    navigate("/", { replace: true });
  }, [navigate]);

  useEffect(() => {
    const storedToken = sessionStorage.getItem("token");
    const storedUser = sessionStorage.getItem("user");
    if (!storedToken || !storedUser) {
      navigate("/", { replace: true });
      return;
    }
    const parsedUser = JSON.parse(storedUser);
    if (parsedUser.role !== "STUDENT") {
      navigate("/", { replace: true });
      return;
    }
    setUser(parsedUser);
    setToken(storedToken);
    setEditData({ name: parsedUser.name || "", email: parsedUser.email || "" });
  }, [navigate]);

  const getDocumentTypeLabel = (type, customName) => {
    if (type === "CUSTOM" && customName) return customName;
    switch ((type || "").toUpperCase()) {
      case "BONAFIDE":
        return "Bonafide Certificate";
      case "ATTENDANCE":
        return "Attendance Certificate";
      case "RECOMMENDATION":
        return "Recommendation Certificate";
      case "CHARACTER":
        return "Character Certificate";
      default:
        return type && type.toLowerCase().includes("certificate") ? type : `${type} Certificate`;
    }
  };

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
      if (!res.ok) return;

      const data = await res.json();
      const incoming = Array.isArray(data) ? data : data.requests || data.data || [];

      const prevMap = previousStatusesRef.current;
      incoming.forEach((request) => {
        const previousStatus = prevMap[request.id];
        if (previousStatus && previousStatus !== request.status) {
          const label = getDocumentTypeLabel(request.documentType, request.customDocumentName);
          if (request.status === "CLASS_INCHARGE_APPROVED") {
            toast.success(`${label} approved by Class Incharge`);
          } else if (request.status === "HOD_APPROVED") {
            toast.success(`${label} approved successfully`);
          } else if (request.status === "REJECTED") {
            toast.error(`${label} request rejected`);
          }
        }
      });

      const nextMap = {};
      incoming.forEach((r) => {
        nextMap[r.id] = r.status;
      });
      previousStatusesRef.current = nextMap;
      setRequests(incoming);
    } catch (err) {
      console.error("Failed to fetch requests", err);
    } finally {
      setLoading(false);
    }
  }, [token, handleLogout]);

  useEffect(() => {
    if (!token) return;
    fetchRequests();
    const interval = setInterval(fetchRequests, 5000);
    return () => clearInterval(interval);
  }, [token, fetchRequests]);

  // Poll profile status so unverified students unlock automatically once Admin approves
  useEffect(() => {
    if (!token) return;
    const syncProfile = async () => {
      try {
        const res = await fetch(apiUrl("/api/auth/me"), {
          headers: getAuthHeaders(token),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!data.user) return;
        setUser((prev) => {
          if (
            prev &&
            prev.verificationStatus === "PENDING" &&
            data.user.verificationStatus === "APPROVED"
          ) {
            toast.success("Your account & email domain have been verified by Admin!");
          } else if (
            prev &&
            prev.verificationStatus !== "REJECTED" &&
            data.user.verificationStatus === "REJECTED"
          ) {
            toast.error("Your registration verification was declined by Admin.");
          }
          sessionStorage.setItem("user", JSON.stringify(data.user));
          return data.user;
        });
      } catch {
        // Ignore transient network errors during background poll
      }
    };
    syncProfile();
    const interval = setInterval(syncProfile, 5000);
    return () => clearInterval(interval);
  }, [token]);

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    if ((user?.verificationStatus || "APPROVED") !== "APPROVED") {
      toast.error(
        "Your account is awaiting verification. Please contact the Admin or College Department."
      );
      return;
    }
    if (!formData.documentType) {
      toast.error("Please select a document type.");
      return;
    }
    if (!formData.academicSession?.trim() || !formData.semester) {
      toast.error("Please fill in Academic Session and Semester.");
      return;
    }

    try {
      setCreating(true);
      const res = await fetch(apiUrl("/api/requests"), {
        method: "POST",
        headers: getAuthHeaders(token, { "Content-Type": "application/json" }),
        body: JSON.stringify({
          documentType:
            formData.documentType === "CUSTOM"
              ? formData.customDocumentName
              : formData.documentType,
          purpose: formData.purpose,
          course: user.course,
          yearOfStudy: user.yearOfStudy,
          academicSession: formData.academicSession,
          semester: formData.semester,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Failed to create request");
        return;
      }

      toast.success("Request created successfully");
      setIsCreateDialogOpen(false);
      setFormData(emptyFormData);
      setIsCustomSession(false);
      setCustomSessionVal("");
      await fetchRequests();
    } catch (err) {
      console.error("Create request failed", err);
      toast.error("Request failed");
    } finally {
      setCreating(false);
    }
  };

  const handleSaveProfile = () => {
    const updatedUser = { ...user, name: editData.name, email: editData.email };
    setUser(updatedUser);
    sessionStorage.setItem("user", JSON.stringify(updatedUser));
    setIsEditOpen(false);
    toast.success("Profile updated locally");
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "PENDING":
        return (
          <Badge variant="outline" className="border-yellow-200 bg-yellow-50 text-yellow-700 px-3 py-1">
            <Clock className="mr-1.5 h-3 w-3" /> Pending
          </Badge>
        );
      case "CLASS_INCHARGE_APPROVED":
        return (
          <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700 px-3 py-1">
            <Clock className="mr-1.5 h-3 w-3" /> With HOD
          </Badge>
        );
      case "HOD_APPROVED":
      case "COMPLETED":
        return (
          <Badge variant="outline" className="border-green-200 bg-green-50 text-green-700 px-3 py-1">
            <CheckCircle className="mr-1.5 h-3 w-3" /> Approved
          </Badge>
        );
      case "REJECTED":
        return (
          <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700 px-3 py-1">
            <XCircle className="mr-1.5 h-3 w-3" /> Rejected
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (!user || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-6">
        <div className="mx-auto max-w-7xl animate-pulse space-y-6">
          <div className="h-16 rounded-2xl bg-white/80 border border-gray-200" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="h-28 rounded-2xl bg-white/80 border border-gray-200" />
            <div className="h-28 rounded-2xl bg-white/80 border border-gray-200" />
            <div className="h-28 rounded-2xl bg-white/80 border border-gray-200" />
          </div>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="h-96 rounded-2xl bg-white/80 border border-gray-200" />
            <div className="lg:col-span-2 h-[500px] rounded-2xl bg-white/80 border border-gray-200" />
          </div>
        </div>
      </div>
    );
  }

  const pendingRequests = requests.filter(
    (r) => r.status === "PENDING" || r.status === "CLASS_INCHARGE_APPROVED"
  );
  const approvedHistory = requests.filter(
    (r) => r.status === "HOD_APPROVED" || r.status === "COMPLETED"
  );
  const rejectedHistory = requests.filter((r) => r.status === "REJECTED");

  const filteredRequests = requests.filter((r) => {
    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "APPROVED"
        ? r.status === "HOD_APPROVED" || r.status === "COMPLETED"
        : r.status === statusFilter);
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (r.documentType || "").toLowerCase().includes(q) ||
      (r.purpose || "").toLowerCase().includes(q) ||
      (r.certificateId || "").toLowerCase().includes(q) ||
      (r.academicSession || "").toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const completionRate =
    requests.length > 0 ? Math.round((approvedHistory.length / requests.length) * 100) : 0;

  const verificationStatus = user.verificationStatus || "APPROVED";
  const isAccountVerified = verificationStatus === "APPROVED";

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      {/* Sticky Frosted Glass Header */}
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
                  Student Portal
                  <span className="hidden sm:inline"> • KDKCE Nagpur</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4 shrink-0">
              <ThemeToggle />
              <div className="hidden md:flex items-center rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
                <StatusDot status="online" label="Auto-sync active" size="sm" />
              </div>
              <div className="hidden sm:flex flex-col items-end text-right">
                <span className="text-sm font-semibold text-gray-900 leading-tight">
                  {user.name}
                </span>
                <span className="text-[10px] font-medium text-gray-500 uppercase tracking-wider">
                  {user.role}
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
        {!isAccountVerified && (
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
                    ? "Registration Verification Declined"
                    : user.domainUnverified
                    ? `Unverified Email Domain (${user.emailDomain ? `@${user.emailDomain}` : "Pending Check"})`
                    : "Account Pending Admin Verification"}
                </h3>
                <p
                  className={`text-xs leading-relaxed ${
                    verificationStatus === "REJECTED" ? "text-red-700" : "text-yellow-800"
                  }`}
                >
                  {verificationStatus === "REJECTED"
                    ? "Your email domain or registration could not be verified by the Administrator. Please contact the Admin or your College Department for login and registration verification."
                    : `Your email domain (${user.emailDomain ? `@${user.emailDomain}` : user.email}) is not on the college's verified domain list. Your request has been sent to the Admin Panel — please contact the Admin or College Department for login and registration verification.`}
                </p>
                {user.verificationNote && (
                  <p className="text-xs font-medium text-gray-800 pt-1">
                    <strong>Admin Note:</strong> {user.verificationNote}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Welcome Banner & KPI Stats */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Card className="relative overflow-hidden rounded-2xl border-blue-100 bg-white card-hover animate-fade-up stagger-1">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Total Requests
                </p>
                <h3 className="text-3xl font-bold text-gray-900">
                  <AnimatedCounter value={requests.length} />
                </h3>
                <p className="text-xs text-blue-600 font-medium">
                  {completionRate}% issued rate
                </p>
              </div>
              <div className="rounded-2xl bg-blue-50 border border-blue-100 p-3.5 text-blue-600">
                <FileText className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="h-1 w-full bg-gradient-to-r from-blue-500 to-indigo-500" />
          </Card>

          <Card className="relative overflow-hidden rounded-2xl border-yellow-100 bg-white card-hover animate-fade-up stagger-2">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Pending Reviews
                </p>
                <h3 className="text-3xl font-bold text-yellow-600">
                  <AnimatedCounter value={pendingRequests.length} />
                </h3>
                <p className="text-xs text-gray-500 font-medium">In approval workflow</p>
              </div>
              <div className="rounded-2xl bg-yellow-50 border border-yellow-100 p-3.5 text-yellow-600">
                <Clock className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="h-1 w-full bg-yellow-400" />
          </Card>

          <Card className="relative overflow-hidden rounded-2xl border-green-100 bg-white card-hover animate-fade-up stagger-3">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Completed Certificates
                </p>
                <h3 className="text-3xl font-bold text-green-600">
                  <AnimatedCounter value={approvedHistory.length} />
                </h3>
                <p className="text-xs text-green-600 font-medium">Ready to download</p>
              </div>
              <div className="rounded-2xl bg-green-50 border border-green-100 p-3.5 text-green-600">
                <CheckCircle className="h-6 w-6" />
              </div>
            </CardContent>
            <div className="h-1 w-full bg-green-500" />
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 items-start">
          {/* Sticky Left Profile Sidebar */}
          <div className="lg:col-span-1 lg:sticky lg:top-24 space-y-6 animate-fade-up stagger-2">
            <Card className="overflow-hidden rounded-2xl border border-gray-200 shadow-sm bg-white">
              <div className="h-24 banner-pattern flex items-start justify-end p-4">
                <Badge className="bg-white/20 text-white border border-white/30 backdrop-blur-sm uppercase tracking-wider text-[10px]">
                  {user.role}
                </Badge>
              </div>
              <div className="-mt-11 flex flex-col items-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-blue-600 to-indigo-600 text-2xl font-bold text-white shadow-md">
                  {(user.name || "S").charAt(0).toUpperCase()}
                </div>
                <div className="mt-3 text-center px-4">
                  <h2 className="text-xl font-bold text-gray-900">{user.name}</h2>
                  <p className="text-xs text-gray-500 mt-0.5">{user.email}</p>
                </div>
              </div>
              <CardContent className="p-6 space-y-4">
                <div className="border-t border-gray-100 pt-4 space-y-3">
                  <div className="flex items-center text-sm">
                    <Hash className="mr-3 h-4 w-4 text-blue-500 shrink-0" />
                    <span className="text-gray-500 w-24 shrink-0 font-medium">College ID</span>
                    <span className="text-gray-900 font-semibold truncate">{user.collegeId || "-"}</span>
                  </div>
                  <div className="flex items-center text-sm">
                    <Hash className="mr-3 h-4 w-4 text-blue-500 shrink-0" />
                    <span className="text-gray-500 w-24 shrink-0 font-medium">Roll Number</span>
                    <span className="text-gray-900 font-semibold truncate">{user.rollNumber || "-"}</span>
                  </div>
                  <div className="flex items-center text-sm">
                    <BookOpen className="mr-3 h-4 w-4 text-blue-500 shrink-0" />
                    <span className="text-gray-500 w-24 shrink-0 font-medium">Course</span>
                    <span className="text-gray-900 font-semibold">{user.course || "-"}</span>
                  </div>
                  <div className="flex items-center text-sm">
                    <Milestone className="mr-3 h-4 w-4 text-blue-500 shrink-0" />
                    <span className="text-gray-500 w-24 shrink-0 font-medium">Year</span>
                    <span className="text-gray-900 font-semibold">{user.yearOfStudy || "-"}</span>
                  </div>
                  {user.branch && (
                    <div className="flex items-start text-sm">
                      <Building className="mr-3 h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                      <span className="text-gray-500 w-24 shrink-0 font-medium">Branch</span>
                      <span className="text-gray-900 font-semibold leading-snug">{user.branch}</span>
                    </div>
                  )}
                  <div className="flex items-center text-sm">
                    <Layers className="mr-3 h-4 w-4 text-blue-500 shrink-0" />
                    <span className="text-gray-500 w-24 shrink-0 font-medium">Section</span>
                    <span className="text-gray-900 font-semibold">{user.section || "-"}</span>
                  </div>
                </div>

                <div className="border-t border-gray-100 pt-4 flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1 rounded-xl h-10 text-xs font-semibold"
                    onClick={() => {
                      setEditData({ name: user.name || "", email: user.email || "" });
                      setIsEditOpen(true);
                    }}
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    Edit Profile
                  </Button>
                  <Button
                    variant="ghost"
                    className="flex-1 rounded-xl h-10 text-red-600 hover:bg-red-50 hover:text-red-700 text-xs font-semibold"
                    onClick={handleLogout}
                  >
                    Sign Out
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Main Workspace */}
          <div className="lg:col-span-2 space-y-5 animate-fade-up stagger-3">
            {/* Tabs + New Request */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <SegmentedControl
                bordered
                tone="accent"
                label="Student Dashboard Sections"
                value={activeTab}
                onValueChange={setActiveTab}
                className="rounded-xl max-w-full"
                options={[
                  { id: "requests", label: "My Requests", count: requests.length },
                  { id: "history", label: "History", count: approvedHistory.length + rejectedHistory.length },
                  { id: "certificates", label: "Certificates", count: approvedHistory.length },
                ].map((tab) => ({
                  value: tab.id,
                  label: tab.label,
                  accessory: (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        activeTab === tab.id
                          ? "bg-blue-50 text-blue-600"
                          : "bg-gray-200/80 text-gray-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  ),
                }))}
              />

              <Button
                disabled={!isAccountVerified}
                onClick={() => setIsCreateDialogOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm hover:shadow-md h-10 px-5 shrink-0 transition-all active:scale-[0.98]"
              >
                <Plus className="mr-2 h-4 w-4" />
                New Request
              </Button>
            </div>

            {/* Search & Status Filters (My Requests Tab) */}
            {activeTab === "requests" && requests.length > 0 && (
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white p-3 rounded-2xl border border-gray-200/80 shadow-xs">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search certificate, purpose, or ID..."
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-gray-200 text-sm bg-gray-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition"
                  />
                </div>
                <SegmentedControl
                  bordered
                  size="sm"
                  tone="accent"
                  label="Filter Request Status"
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                  className="max-w-full"
                  options={[
                    { value: "ALL", label: "All" },
                    { value: "PENDING", label: "Pending" },
                    { value: "CLASS_INCHARGE_APPROVED", label: "With HOD" },
                    { value: "APPROVED", label: "Approved" },
                    { value: "REJECTED", label: "Rejected" },
                  ]}
                />
              </div>
            )}

            {/* MY REQUESTS TAB */}
            {activeTab === "requests" && (
              <div key="tab-requests" className="space-y-4 animate-tab-enter">
                {requests.length === 0 ? (
                  <Card className="border-dashed border-2 border-blue-200 bg-white rounded-2xl">
                    <CardContent className="py-14 text-center">
                      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-100">
                        <FileText className="h-7 w-7" />
                      </div>
                      <h3 className="mb-2 text-lg font-bold text-gray-900">No Requests Yet</h3>
                      <p className="mb-6 text-sm text-gray-500 max-w-sm mx-auto">
                        Start by creating a new document request. Your live approval progress and certificate downloads will appear here.
                      </p>
                      <Button
                        onClick={() => setIsCreateDialogOpen(true)}
                        className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-6"
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Create First Request
                      </Button>
                    </CardContent>
                  </Card>
                ) : filteredRequests.length === 0 ? (
                  <Card className="rounded-2xl border border-gray-200 bg-white">
                    <CardContent className="py-12 text-center text-sm text-gray-500">
                      No requests match your current search or filter.
                    </CardContent>
                  </Card>
                ) : (
                  filteredRequests.map((request, cardIdx) => {
                    const isRejected = request.status === "REJECTED";
                    let currentStage = 0;
                    if (request.status === "PENDING") currentStage = 1;
                    else if (request.status === "CLASS_INCHARGE_APPROVED") currentStage = 2;
                    else if (request.status === "HOD_APPROVED" || request.status === "COMPLETED") currentStage = 4;
                    else if (isRejected) currentStage = request.hodComments ? 2 : 1;

                    const lineWidth =
                      currentStage === 1 ? "33.33%" : currentStage === 2 ? "66.66%" : currentStage === 4 ? "100%" : "0%";

                    return (
                      <Card
                        key={request.id}
                        className="overflow-hidden border border-gray-200 bg-white rounded-2xl card-hover animate-fade-up"
                        style={{ animationDelay: `${Math.min(cardIdx * 55, 250)}ms` }}
                      >
                        <CardHeader className="pb-4">
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                            <div className="flex items-start gap-3">
                              <div className="rounded-xl bg-blue-50 border border-blue-100 p-2.5 text-blue-600 shrink-0">
                                <GraduationCap className="h-5 w-5" />
                              </div>
                              <div>
                                <CardTitle className="text-lg font-bold text-gray-900">
                                  {getDocumentTypeLabel(request.documentType, request.customDocumentName)}
                                </CardTitle>
                                <CardDescription className="text-xs mt-1 text-gray-500 flex items-center gap-1.5">
                                  <Calendar className="h-3.5 w-3.5" />
                                  Requested on {formatDate(request.createdAt)}
                                </CardDescription>
                              </div>
                            </div>
                            <div className="shrink-0">{getStatusBadge(request.status)}</div>
                          </div>

                          {/* Metadata Pills */}
                          <div className="flex flex-wrap gap-2 pt-3">
                            {request.course && (
                              <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-[11px] font-medium text-gray-700">
                                {request.course}
                              </span>
                            )}
                            {request.semester && (
                              <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-[11px] font-medium text-gray-700">
                                {request.semester}
                              </span>
                            )}
                            {request.academicSession && (
                              <span className="rounded-lg bg-blue-50 border border-blue-100 px-2.5 py-1 text-[11px] font-medium text-blue-700">
                                Session {request.academicSession}
                              </span>
                            )}
                            {request.attendancePercentage != null && (
                              <span className="rounded-lg bg-green-50 border border-green-100 px-2.5 py-1 text-[11px] font-medium text-green-700">
                                Attendance {request.attendancePercentage}%
                              </span>
                            )}
                          </div>
                        </CardHeader>

                        <CardContent className="space-y-5">
                          {/* Animated 4-Stage Approval Stepper */}
                          <div className="bg-gray-50/70 rounded-xl p-4 sm:p-5 border border-gray-100">
                            <div className="relative flex flex-col md:flex-row items-center justify-between gap-5 md:gap-4">
                              <div className="absolute top-[20px] left-8 right-8 h-1 rounded-full bg-gray-200 md:block hidden overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-700 ease-out ${
                                    isRejected
                                      ? "bg-red-500"
                                      : currentStage < 4
                                      ? "stepper-track-active"
                                      : "bg-green-500"
                                  }`}
                                  style={{ width: lineWidth }}
                                />
                              </div>

                              {[
                                { label: "Submitted", sub: "Request Sent", icon: Send },
                                { label: "Class Incharge", sub: "Review & Sign", icon: ShieldCheck },
                                { label: "HOD Approval", sub: "Final Signoff", icon: Award },
                                { label: "Completed", sub: "PDF Ready", icon: Check },
                              ].map((step, idx) => {
                                const StepIcon = step.icon;
                                let stepState = "pending";
                                if (isRejected) {
                                  if (currentStage === idx) stepState = "rejected";
                                  else if (idx < currentStage) stepState = "completed";
                                } else {
                                  if (idx < currentStage) stepState = "completed";
                                  else if (idx === currentStage) stepState = "active";
                                }

                                return (
                                  <div
                                    key={idx}
                                    className="relative z-10 flex flex-row md:flex-col items-center gap-3 md:gap-2 w-full md:w-auto md:text-center"
                                  >
                                    <div
                                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-300 ${
                                        stepState === "completed"
                                          ? "bg-green-600 border-green-600 text-white shadow-sm"
                                          : stepState === "active"
                                          ? "bg-white border-green-500 text-green-600 animate-stepper-pulse"
                                          : stepState === "rejected"
                                          ? "bg-red-500 border-red-500 text-white animate-stepper-pulse-rejected"
                                          : "bg-white border-gray-200 text-gray-400"
                                      }`}
                                    >
                                      {stepState === "rejected" ? (
                                        <XCircle className="h-5 w-5" />
                                      ) : stepState === "completed" ? (
                                        <Check className="h-5 w-5 stroke-[3px]" />
                                      ) : (
                                        <StepIcon className="h-4 w-4" />
                                      )}
                                    </div>
                                    <div className="flex flex-col md:items-center">
                                      <span
                                        className={`text-xs font-bold ${
                                          stepState === "rejected"
                                            ? "text-red-600"
                                            : stepState === "completed"
                                            ? "text-green-700"
                                            : stepState === "active"
                                            ? "text-green-600"
                                            : "text-gray-500"
                                        }`}
                                      >
                                        {step.label}
                                      </span>
                                      <span className="text-[10px] text-gray-400 hidden sm:inline md:block mt-0.5">
                                        {step.sub}
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            <div className="mt-4 border-t border-gray-200/70 pt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-gray-500">
                              <span>
                                Current Stage:{" "}
                                <strong className={isRejected ? "text-red-600" : "text-gray-800"}>
                                  {isRejected
                                    ? "Rejected"
                                    : request.status === "PENDING"
                                    ? "Verification by Class Incharge"
                                    : request.status === "CLASS_INCHARGE_APPROVED"
                                    ? "Final Signature by HOD"
                                    : "Approved & Issued"}
                                </strong>
                              </span>
                              <span>Updated: {formatDate(request.createdAt)}</span>
                            </div>
                          </div>

                          {/* Purpose */}
                          <div className="space-y-1.5 text-sm">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                              Purpose
                            </span>
                            <p className="text-gray-700 font-medium leading-relaxed bg-gray-50 rounded-xl p-3.5 border border-gray-100">
                              {request.purpose}
                            </p>
                          </div>

                          {/* Rejection box */}
                          {isRejected && (request.classInchargeComments || request.hodComments) && (
                            <div className="flex items-start space-x-3 rounded-xl border border-red-200 bg-red-50/70 p-4">
                              <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                              <div className="space-y-1.5">
                                <h4 className="text-sm font-bold text-red-800">Faculty Remarks</h4>
                                {request.classInchargeComments && (
                                  <p className="text-xs text-red-700">
                                    <strong>Class Incharge:</strong> {request.classInchargeComments}
                                  </p>
                                )}
                                {request.hodComments && (
                                  <p className="text-xs text-red-700">
                                    <strong>HOD:</strong> {request.hodComments}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Approved feedback */}
                          {!isRejected && (request.classInchargeComments || request.hodComments) && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                              {request.classInchargeComments && (
                                <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3">
                                  <strong className="block font-semibold text-blue-700 mb-1">
                                    Class Incharge Feedback
                                  </strong>
                                  <p className="text-gray-700">{request.classInchargeComments}</p>
                                </div>
                              )}
                              {request.hodComments && (
                                <div className="rounded-xl border border-green-100 bg-green-50/40 p-3">
                                  <strong className="block font-semibold text-green-700 mb-1">
                                    HOD Feedback
                                  </strong>
                                  <p className="text-gray-700">{request.hodComments}</p>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Certificate download footer */}
                          {(request.certificateId || request.certificateUrl) && (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-gray-100 pt-4">
                              {request.certificateId && (
                                <div className="space-y-1">
                                  <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block">
                                    Certificate Reference ID
                                  </span>
                                  <code className="text-xs font-mono text-gray-800 font-bold bg-gray-100 border border-gray-200 rounded-lg px-2.5 py-1 inline-block">
                                    {request.certificateId}
                                  </code>
                                </div>
                              )}
                              {request.certificateUrl && (
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={downloadingId === request.id}
                                  onClick={() => handleDownloadCertificate(request)}
                                  className="inline-flex items-center justify-center bg-green-600 hover:bg-green-700 text-white rounded-xl shadow-sm hover:shadow-md h-10 px-5 text-xs font-semibold transition-all active:scale-[0.98]"
                                >
                                  {downloadingId === request.id ? (
                                    <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                  ) : (
                                    <Download className="mr-2 h-4 w-4" />
                                  )}
                                  {downloadingId === request.id ? "Downloading..." : "Download Certificate (.pdf)"}
                                </Button>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            )}

            {/* HISTORY TAB */}
            {activeTab === "history" && (
              <div key="tab-history" className="space-y-6 animate-tab-enter">
                <Card className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
                  <CardHeader className="border-b border-gray-100 pb-4">
                    <CardTitle className="text-lg font-bold text-gray-900">Approved History</CardTitle>
                    <CardDescription className="text-xs">
                      Previously approved document requests
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    {approvedHistory.length === 0 ? (
                      <div className="py-8 text-center text-sm text-gray-500">
                        <CheckCircle className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                        No approved requests found.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {approvedHistory.map((request, i) => (
                          <div
                            key={request.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 rounded-xl border border-green-100 bg-green-50/40 p-4 card-hover animate-fade-up"
                            style={{ animationDelay: `${Math.min(i * 45, 220)}ms` }}
                          >
                            <div className="space-y-1 min-w-0">
                              <p className="font-bold text-sm text-gray-900">
                                {getDocumentTypeLabel(request.documentType, request.customDocumentName)}
                              </p>
                              <p className="text-xs text-gray-500">
                                Approved on {formatDate(request.createdAt)}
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

                <Card className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
                  <CardHeader className="border-b border-gray-100 pb-4">
                    <CardTitle className="text-lg font-bold text-gray-900">Rejected History</CardTitle>
                    <CardDescription className="text-xs">
                      Previously rejected document requests
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    {rejectedHistory.length === 0 ? (
                      <div className="py-8 text-center text-sm text-gray-500">
                        <XCircle className="mx-auto mb-2 h-8 w-8 text-gray-300" />
                        No rejected requests found.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {rejectedHistory.map((request, i) => (
                          <div
                            key={request.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 rounded-xl border border-red-100 bg-red-50/40 p-4 card-hover animate-fade-up"
                            style={{ animationDelay: `${Math.min(i * 45, 220)}ms` }}
                          >
                            <div className="space-y-1 min-w-0">
                              <p className="font-bold text-sm text-gray-900">
                                {getDocumentTypeLabel(request.documentType, request.customDocumentName)}
                              </p>
                              <p className="text-xs text-gray-500">
                                Rejected on {formatDate(request.createdAt)}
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
              </div>
            )}

            {/* CERTIFICATES TAB */}
            {activeTab === "certificates" && (
              <div key="tab-certs" className="animate-tab-enter">
                <Card className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
                  <CardHeader className="border-b border-gray-100 pb-4">
                    <CardTitle className="text-lg font-bold text-gray-900">Issued Certificates</CardTitle>
                    <CardDescription className="text-xs">
                      Download your approved and QR-verified digital certificates
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-6">
                    {approvedHistory.length === 0 ? (
                      <div className="py-12 text-center">
                        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-50 text-gray-400 border border-gray-200">
                          <FileText className="h-6 w-6" />
                        </div>
                        <h3 className="mb-2 text-base font-bold text-gray-900">
                          No Certificates Issued
                        </h3>
                        <p className="text-xs text-gray-500 max-w-sm mx-auto">
                          Your approved academic certificates will appear here once ready for download.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {approvedHistory.map((request, i) => (
                          <div
                            key={request.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4 card-hover animate-fade-up"
                            style={{ animationDelay: `${Math.min(i * 45, 220)}ms` }}
                          >
                            <div className="flex items-start gap-3">
                              <div className="rounded-xl bg-green-50 border border-green-100 p-2.5 text-green-600 shrink-0">
                                <Award className="h-5 w-5" />
                              </div>
                              <div className="space-y-1">
                                <h4 className="font-bold text-sm text-gray-900">
                                  {getDocumentTypeLabel(request.documentType, request.customDocumentName)}
                                </h4>
                                <p className="text-xs text-gray-500">
                                  Reference ID:{" "}
                                  <code className="font-mono text-gray-800 bg-gray-100 px-1.5 py-0.5 rounded border border-gray-200 break-all">
                                    {request.certificateId || "-"}
                                  </code>
                                </p>
                                <p className="text-[11px] text-gray-400">
                                  Issued on {formatDate(request.createdAt)}
                                </p>
                              </div>
                            </div>
                            {request.certificateUrl ? (
                              <Button
                                type="button"
                                size="sm"
                                disabled={downloadingId === request.id}
                                onClick={() => handleDownloadCertificate(request)}
                                className="w-full sm:w-auto inline-flex items-center justify-center bg-green-600 hover:bg-green-700 text-white rounded-xl shadow-sm h-9 px-4 text-xs font-semibold transition-all active:scale-[0.98]"
                              >
                                {downloadingId === request.id ? (
                                  <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                ) : (
                                  <Download className="mr-2 h-4 w-4" />
                                )}
                                {downloadingId === request.id ? "Downloading..." : "Download PDF"}
                              </Button>
                            ) : (
                              <Button size="sm" disabled className="rounded-xl">
                                <Download className="mr-2 h-4 w-4" /> Download
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Create Request Dialog */}
      <Dialog open={isCreateDialogOpen} onClose={() => setIsCreateDialogOpen(false)}>
        <h3 className="text-lg font-bold text-gray-900">Create Document Request</h3>
        <p className="text-sm text-gray-500 mb-5">
          Fill out the form below to request a new academic certificate.
        </p>
        <form className="space-y-4" onSubmit={handleCreateRequest}>
          <div className="space-y-2">
            <Label htmlFor="documentType">Document Type</Label>
            <select
              id="documentType"
              value={formData.documentType}
              onChange={(e) => setFormData((prev) => ({ ...prev, documentType: e.target.value }))}
              className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              required
            >
              <option value="">Select document type</option>
              <option value="BONAFIDE">Bonafide Certificate</option>
              <option value="ATTENDANCE">Attendance Certificate</option>
              <option value="RECOMMENDATION">Recommendation Certificate</option>
              <option value="CHARACTER">Character Certificate</option>
              <option value="CUSTOM">Custom Document</option>
            </select>
          </div>

          {formData.documentType === "CUSTOM" && (
            <div className="space-y-2">
              <Label htmlFor="customDocumentName">Custom Document Name</Label>
              <Input
                id="customDocumentName"
                value={formData.customDocumentName}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, customDocumentName: e.target.value }))
                }
                placeholder="Enter document name"
                required
              />
            </div>
          )}

          {formData.documentType && (
            <>
              <div className="space-y-2">
                <Label>Academic Session</Label>
                <select
                  value={isCustomSession ? "CUSTOM" : formData.academicSession}
                  onChange={(e) => {
                    if (e.target.value === "CUSTOM") {
                      setIsCustomSession(true);
                      setFormData((prev) => ({ ...prev, academicSession: customSessionVal }));
                    } else {
                      setIsCustomSession(false);
                      setFormData((prev) => ({ ...prev, academicSession: e.target.value }));
                    }
                  }}
                  className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  required
                >
                  <option value="">Select Academic Session</option>
                  {academicSessions.map((session) => (
                    <option key={session} value={session}>
                      {session}
                    </option>
                  ))}
                  <option value="CUSTOM">Other (Enter custom session)</option>
                </select>
              </div>

              {isCustomSession && (
                <div className="space-y-2">
                  <Label htmlFor="customAcademicSession">Custom Academic Session</Label>
                  <Input
                    id="customAcademicSession"
                    value={customSessionVal}
                    onChange={(e) => {
                      setCustomSessionVal(e.target.value);
                      setFormData((prev) => ({ ...prev, academicSession: e.target.value }));
                    }}
                    placeholder="e.g. 2024-2025"
                    required
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label>Current Semester</Label>
                <select
                  value={formData.semester}
                  onChange={(e) => setFormData((prev) => ({ ...prev, semester: e.target.value }))}
                  className="w-full h-10 border border-gray-300 rounded-lg px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  required
                >
                  <option value="">Select Current Semester</option>
                  {Array.from(
                    { length: engineeringCourses.includes(user.course || "") ? 8 : 6 },
                    (_, i) => i + 1
                  ).map((sem) => (
                    <option key={sem} value={`Semester ${sem}`}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="space-y-2">
            <Label htmlFor="purpose">Purpose</Label>
            <Input
              id="purpose"
              value={formData.purpose}
              onChange={(e) => setFormData((prev) => ({ ...prev, purpose: e.target.value }))}
              placeholder="Purpose of the document"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="additionalDetails">Additional Details (Optional)</Label>
            <Textarea
              id="additionalDetails"
              value={formData.additionalDetails}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, additionalDetails: e.target.value }))
              }
              placeholder="Any additional information"
              rows={3}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button type="submit" disabled={creating} className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white">
              {creating ? "Creating Request..." : "Create Request"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Edit Profile Dialog */}
      <Dialog open={isEditOpen} onClose={() => setIsEditOpen(false)} maxWidth="max-w-[420px]">
        <h3 className="text-lg font-bold text-gray-900">Edit Profile</h3>
        <p className="text-sm text-gray-500 mb-5">Update your local dashboard details.</p>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="studentName">Name</Label>
            <Input
              id="studentName"
              value={editData.name}
              onChange={(e) => setEditData((prev) => ({ ...prev, name: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="studentEmail">Email</Label>
            <Input
              id="studentEmail"
              value={editData.email}
              onChange={(e) => setEditData((prev) => ({ ...prev, email: e.target.value }))}
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsEditOpen(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white" onClick={handleSaveProfile}>
              Save
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
