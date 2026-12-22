import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  DoorClosed,
  DoorOpen,
  Building2,
  MapPin,
  Phone,
  Mail,
  Linkedin,
  Github,
  KeyRound,
  ShieldCheck,
  ArrowLeft,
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
  Input,
  Label,
} from "../components/ui";
import { apiUrl } from "../api/client";
import ThemeToggle from "../components/ThemeToggle";
import SegmentedControl from "../components/arc/segmented-control/segmented-control";

export default function HomePage() {
  const navigate = useNavigate();
  const [loginType, setLoginType] = useState("student"); // student | faculty | admin | register
  const [authMethod, setAuthMethod] = useState("password"); // password | otp (default: password)

  // Login OTP state (isolated per tab & separate from reset OTP!)
  const [otpStep, setOtpStep] = useState(false);
  const [otpOwnerTab, setOtpOwnerTab] = useState(null); // "student" | "faculty"
  const [loginOtp, setLoginOtp] = useState(["", "", "", "", "", ""]);
  const [otpEmail, setOtpEmail] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [canResend, setCanResend] = useState(true);

  // Forgot / Reset Password state (completely separate from login OTP!)
  const [forgotStep, setForgotStep] = useState(false);
  const [resetStep, setResetStep] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Controlled login inputs (cleanly cleared when switching tabs)
  const [studentEmail, setStudentEmail] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [facultyEmail, setFacultyEmail] = useState("");
  const [facultyPassword, setFacultyPassword] = useState("");
  const [facultyRole, setFacultyRole] = useState("class-incharge");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  // Register state
  const [registerRole, setRegisterRole] = useState("STUDENT");
  const [registerEmail, setRegisterEmail] = useState("");
  const [branch, setBranch] = useState("");
  const [course, setCourse] = useState("");
  const [section, setSection] = useState("");
  const [domainPolicy, setDomainPolicy] = useState({ allowAll: true, allowedDomains: [] });
  const [domainNotice, setDomainNotice] = useState(null);
  const [registerInfoNotice, setRegisterInfoNotice] = useState(null);
  const [registerOtpStep, setRegisterOtpStep] = useState(false);
  const [registerOtp, setRegisterOtp] = useState("");
  const [registerPendingEmail, setRegisterPendingEmail] = useState("");
  const [registerPayload, setRegisterPayload] = useState(null);
  const [registerResendTimer, setRegisterResendTimer] = useState(0);
  const [registerVerifying, setRegisterVerifying] = useState(false);

  // Password visibility
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showFacultyPassword, setShowFacultyPassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);

  // Feedback & validation state
  const [roleError, setRoleError] = useState("");
  const [passwordShake, setPasswordShake] = useState(false);
  const [roleShake, setRoleShake] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [stats, setStats] = useState({ students: 0, faculty: 0, documents: 0 });
  const [statsLoading, setStatsLoading] = useState(true);

  const resetLoginOtpState = () => {
    setOtpStep(false);
    setOtpOwnerTab(null);
    setLoginOtp(["", "", "", "", "", ""]);
    setOtpEmail("");
    setResendTimer(0);
    setCanResend(true);
  };

  const resetForgotState = () => {
    setForgotStep(false);
    setResetStep(false);
    setResetEmail("");
    setResetOtp("");
    setNewPassword("");
  };

  const resetRegisterOtpState = () => {
    setRegisterOtpStep(false);
    setRegisterOtp("");
    setRegisterPendingEmail("");
    setRegisterPayload(null);
    setRegisterResendTimer(0);
  };

  const handleTabChange = (nextTab) => {
    setLoginType(nextTab);
    setAuthMethod("password");
    setError(null);
    setPasswordError("");
    setRoleError("");
    resetLoginOtpState();
    resetForgotState();
    resetRegisterOtpState();
  };

  const handleAuthMethodChange = (method) => {
    setAuthMethod(method);
    setError(null);
    setPasswordError("");
    setRoleError("");
    resetLoginOtpState();
  };

  useEffect(() => {
    const updateStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);
    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);

  useEffect(() => {
    const loadStats = async () => {
      setStatsLoading(true);
      try {
        const res = await fetch(apiUrl("/api/stats"));
        if (!res.ok) return;
        const data = await res.json();
        setStats({
          students: data.students || 0,
          faculty: data.faculty || 0,
          documents: data.documents || 0,
        });
      } catch (err) {
        console.error("Failed to load stats", err);
      } finally {
        setStatsLoading(false);
      }
    };
    loadStats();
  }, []);

  useEffect(() => {
    const loadDomainPolicy = async () => {
      try {
        const res = await fetch(apiUrl("/api/domain-policy"));
        if (!res.ok) return;
        const data = await res.json();
        setDomainPolicy({
          allowAll: data.allowAll !== false,
          allowedDomains: Array.isArray(data.allowedDomains) ? data.allowedDomains : [],
        });
      } catch (err) {
        console.error("Failed to load domain policy", err);
      }
    };
    loadDomainPolicy();
  }, []);

  useEffect(() => {
    if (registerResendTimer <= 0) return;
    const interval = setInterval(() => setRegisterResendTimer((prev) => prev - 1), 1000);
    return () => clearInterval(interval);
  }, [registerResendTimer]);

  useEffect(() => {
    if (resendTimer <= 0) {
      setCanResend(true);
      return;
    }
    const interval = setInterval(() => setResendTimer((prev) => prev - 1), 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  const redirectByRole = (role) => {
    if (role === "STUDENT") {
      navigate("/student/dashboard");
    } else if (role === "CLASS_INCHARGE" || role === "HOD") {
      navigate("/faculty/dashboard");
    } else if (role === "ADMIN") {
      navigate("/admin/dashboard");
    }
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setPasswordError("");
    setRoleError("");

    let email = studentEmail;
    let password = studentPassword;
    let role = "STUDENT";

    if (loginType === "faculty") {
      email = facultyEmail;
      password = facultyPassword;
      role = facultyRole === "class-incharge" ? "CLASS_INCHARGE" : "HOD";
    } else if (loginType === "admin") {
      email = adminEmail;
      password = adminPassword;
      role = "ADMIN";
    }

    try {
      const response = await fetch(apiUrl("/api/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (loginType === "faculty" && data.message === "Invalid role selected") {
          setRoleError("Wrong role selected");
          setRoleShake(true);
          setTimeout(() => setRoleShake(false), 500);
        }
        setError(data.message || "Login failed");
        return;
      }

      sessionStorage.setItem("token", data.token);
      sessionStorage.setItem("user", JSON.stringify(data.user));
      toast.success(`Welcome back, ${data.user.name}`);
      redirectByRole(data.user.role);
    } catch (err) {
      console.error(err);
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (tab) => {
    const email = (tab === "faculty" ? facultyEmail : studentEmail).trim();
    const password = tab === "faculty" ? facultyPassword : studentPassword;
    const role =
      tab === "faculty"
        ? facultyRole === "class-incharge"
          ? "CLASS_INCHARGE"
          : "HOD"
        : "STUDENT";

    if (!email) {
      toast.error("Please enter your email first");
      return;
    }
    if (!password) {
      toast.error("Please enter your password first");
      return;
    }

    try {
      setOtpLoading(true);
      setError(null);
      setPasswordError("");
      setRoleError("");

      const res = await fetch(apiUrl("/api/auth/send-otp"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (tab === "faculty" && data.message === "Invalid role selected") {
          setRoleError("Wrong role selected");
          setRoleShake(true);
          setTimeout(() => setRoleShake(false), 500);
        } else if (data.message === "Invalid password") {
          setPasswordError("Incorrect password");
          setPasswordShake(true);
          setTimeout(() => setPasswordShake(false), 500);
        } else {
          toast.error(data.message || "Failed to send OTP");
          setError(data.message || "Failed to send OTP");
        }
        return;
      }

      setOtpEmail(email);
      setOtpOwnerTab(tab);
      setLoginOtp(["", "", "", "", "", ""]);
      setOtpStep(true);
      setCanResend(false);
      setResendTimer(30);
      toast.success("OTP sent! Check your email");
    } catch (err) {
      console.error("OTP ERROR:", err);
      toast.error("Failed to send OTP. Check backend server.");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const code = loginOtp.join("");
    if (code.length !== 6) {
      toast.error("Please enter the complete 6-digit OTP");
      return;
    }

    try {
      setVerifyLoading(true);
      const res = await fetch(apiUrl("/api/auth/verify-otp"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail, otp: code }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Invalid OTP");
        return;
      }

      sessionStorage.setItem("token", data.token);
      sessionStorage.setItem("user", JSON.stringify(data.user));
      resetLoginOtpState();
      toast.success(`Welcome back, ${data.user.name}`);
      redirectByRole(data.user.role);
    } catch (err) {
      console.error(err);
      toast.error("OTP verification failed");
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      toast.error("Please enter your registered email");
      return;
    }
    try {
      setForgotLoading(true);
      const res = await fetch(apiUrl("/api/auth/forgot-password"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Failed to send reset OTP");
        return;
      }
      setResetOtp("");
      setNewPassword("");
      setResetStep(true);
      toast.success("Reset OTP sent to your email");
    } catch {
      toast.error("Failed to connect to server");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (resetOtp.trim().length !== 6) {
      toast.error("Please enter the 6-digit reset OTP");
      return;
    }
    if (newPassword.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    try {
      setResetLoading(true);
      const res = await fetch(apiUrl("/api/auth/reset-password"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: resetEmail.trim(),
          otp: resetOtp.trim(),
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Failed to reset password");
        return;
      }
      toast.success("Password updated! You can now log in.");
      resetForgotState();
      setAuthMethod("password");
    } catch {
      toast.error("Failed to reset password");
    } finally {
      setResetLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setDomainNotice(null);
    setRegisterInfoNotice(null);

    const form = e.currentTarget;
    const formData = new FormData(form);
    const selectedCourse = formData.get("course");
    const selectedBranch = formData.get("branch");
    const emailVal = String(formData.get("email") || "").trim();

    if ((selectedCourse === "B.Tech" || selectedCourse === "M.Tech") && !selectedBranch) {
      toast.warning("Please select a branch");
      setLoading(false);
      return;
    }

    const payload = {
      name: String(formData.get("name") || "").trim(),
      email: emailVal,
      password: String(formData.get("password") || ""),
      role: registerRole,
      branch: selectedBranch,
      section: formData.get("section"),
      collegeId: formData.get("collegeId"),
      rollNumber: formData.get("rollNumber"),
      employeeId: formData.get("employeeId"),
      course: selectedCourse,
      yearOfStudy: formData.get("yearOfStudy"),
    };

    try {
      const res = await fetch(apiUrl("/api/auth/register/send-otp"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Failed to send verification email");
        return;
      }

      setRegisterPayload(payload);
      setRegisterPendingEmail(emailVal);
      setRegisterOtp("");
      setRegisterOtpStep(true);
      setRegisterResendTimer(30);
      toast.success(data.message || "Verification code sent to your email!");
    } catch (err) {
      console.error(err);
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  };

  const handleResendRegistrationOtp = async () => {
    if (!registerPayload || registerResendTimer > 0 || loading) return;
    setLoading(true);
    try {
      const res = await fetch(apiUrl("/api/auth/register/send-otp"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(registerPayload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Failed to resend verification code");
        return;
      }
      setRegisterResendTimer(30);
      toast.success("A new verification code has been sent to your email");
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyRegistrationOtp = async (e) => {
    e.preventDefault();
    if (registerVerifying) return;
    const cleanCode = registerOtp.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      toast.error("Please enter the 6-digit verification code sent to your email");
      return;
    }

    setRegisterVerifying(true);
    try {
      const res = await fetch(apiUrl("/api/auth/register/verify-otp"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: registerPendingEmail,
          otp: cleanCode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Invalid verification code");
        return;
      }

      const verifiedEmail = registerPendingEmail;
      resetRegisterOtpState();
      setRegisterEmail("");
      setCourse("");
      setBranch("");
      setSection("");

      if (data.domainUnverified) {
        setDomainNotice(
          data.message ||
            "Email verified! Your email domain is not verified. Your request has been sent to the Admin Panel — please contact the Admin or College Department for verification."
        );
        setRegisterInfoNotice(null);
        toast.warning("Email verified & sent to Admin for domain verification.");
      } else if (data.verificationStatus === "PENDING") {
        setRegisterInfoNotice(
          data.message ||
            "Email verified! Your account has been submitted to the Admin Panel for verification. You will be notified by email once approved."
        );
        setDomainNotice(null);
        toast.success("Email verified! Submitted for Admin verification.");
      } else {
        setDomainNotice(null);
        setRegisterInfoNotice(null);
        setStudentEmail(verifiedEmail);
        setLoginType("student");
        setAuthMethod("password");
        toast.success(data.message || "Email verified and registration successful!");
      }
    } catch (err) {
      console.error(err);
      toast.error("Network error");
    } finally {
      setRegisterVerifying(false);
    }
  };

  const renderMethodToggle = () => (
    <div className="space-y-1.5">
      <Label className="text-xs text-gray-500">Choose Login Method</Label>
      <SegmentedControl
        fullWidth
        bordered
        size="sm"
        tone="accent"
        label="Choose Login Method"
        value={authMethod}
        onValueChange={handleAuthMethodChange}
        options={[
          {
            value: "password",
            label: "Password Login",
            icon: <KeyRound className="h-3.5 w-3.5" />,
          },
          {
            value: "otp",
            label: "OTP Login",
            icon: <ShieldCheck className="h-3.5 w-3.5" />,
          },
        ]}
      />
    </div>
  );

  const renderOtpBoxes = (tabId) => (
    <div className="flex justify-between gap-2">
      {loginOtp.map((digit, index) => (
        <input
          key={`${tabId}-otp-${index}`}
          id={`${tabId}-otp-${index}`}
          inputMode="numeric"
          maxLength={1}
          autoComplete="one-time-code"
          className="w-11 h-12 sm:w-12 text-center text-lg font-semibold border border-gray-300 rounded-xl shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition"
          value={digit}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, "");
            if (raw.length > 1) {
              const pasted = raw.slice(0, 6).split("");
              const next = ["", "", "", "", "", ""];
              pasted.forEach((d, i) => {
                next[i] = d;
              });
              setLoginOtp(next);
              const focusIdx = Math.min(pasted.length - 1, 5);
              document.getElementById(`${tabId}-otp-${focusIdx}`)?.focus();
              return;
            }
            const next = [...loginOtp];
            next[index] = raw;
            setLoginOtp(next);
            if (raw && index < 5) {
              document.getElementById(`${tabId}-otp-${index + 1}`)?.focus();
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            const pasted = e.clipboardData
              .getData("text")
              .replace(/\D/g, "")
              .slice(0, 6);
            if (!pasted) return;
            const next = ["", "", "", "", "", ""];
            pasted.split("").forEach((d, i) => {
              next[i] = d;
            });
            setLoginOtp(next);
            document
              .getElementById(`${tabId}-otp-${Math.min(pasted.length - 1, 5)}`)
              ?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !loginOtp[index] && index > 0) {
              document.getElementById(`${tabId}-otp-${index - 1}`)?.focus();
            }
          }}
        />
      ))}
    </div>
  );

  const renderForgotPanel = () => (
    <div className="space-y-4 animate-tab-enter">
      <button
        type="button"
        onClick={resetForgotState}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Login
      </button>

      {!resetStep ? (
        <form onSubmit={handleForgotPassword} className="space-y-4 rounded-xl bg-blue-50/70 border border-blue-100 p-4">
          <div>
            <h4 className="text-sm font-bold text-gray-900">Forgot Password</h4>
            <p className="text-xs text-gray-600 mt-0.5">
              Enter your registered email to receive a 6-digit password reset OTP.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="reset-email">Email Address</Label>
            <Input
              id="reset-email"
              type="email"
              placeholder="Enter your email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              className="h-11 bg-white"
              required
            />
          </div>
          <Button
            type="submit"
            disabled={forgotLoading}
            className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white"
          >
            {forgotLoading && (
              <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            {forgotLoading ? "Sending Reset OTP..." : "Send Reset OTP"}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-4 rounded-xl bg-green-50/70 border border-green-100 p-4">
          <div>
            <h4 className="text-sm font-bold text-gray-900">Reset Your Password</h4>
            <p className="text-xs text-gray-600 mt-0.5">
              Enter the OTP sent to <span className="font-medium text-gray-800">{resetEmail}</span> and choose a new password.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="reset-otp-input">Reset OTP</Label>
            <Input
              id="reset-otp-input"
              inputMode="numeric"
              maxLength={6}
              autoComplete="one-time-code"
              placeholder="Enter 6-digit reset OTP"
              value={resetOtp}
              onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="h-11 bg-white tracking-widest font-semibold"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="reset-new-password">New Password</Label>
            <Input
              id="reset-new-password"
              type="password"
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-11 bg-white"
              required
            />
          </div>
          <Button
            type="submit"
            disabled={resetLoading}
            className="w-full h-11 bg-green-600 hover:bg-green-700 text-white"
          >
            {resetLoading && (
              <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            {resetLoading ? "Updating..." : "Reset Password"}
          </Button>
        </form>
      )}
    </div>
  );

  const isStudentOtpActive = otpStep && otpOwnerTab === "student" && authMethod === "otp";
  const isFacultyOtpActive = otpStep && otpOwnerTab === "faculty" && authMethod === "otp";

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center space-x-4">
              <img
                src="/collegedocs-logo.png"
                alt="CollegeDocs Logo"
                className="w-14 h-14 object-contain"
              />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">CollegeDocs</h1>
                <p className="text-xs text-blue-600 font-medium">KDKCE Nagpur</p>
                <p className="text-sm text-gray-600">
                  Smart Academic Document Management System
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <ThemeToggle />
              <Badge
                variant="outline"
                className={
                  isOnline
                    ? "text-green-700 border-green-200 bg-green-50"
                    : "text-red-700 border-red-200 bg-red-50"
                }
              >
                {isOnline ? "System Online" : "System Offline"}
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Left Column - Hero Section */}
          <div className="space-y-8">
            <div className="text-center lg:text-left">
              <h2 className="text-4xl font-bold tracking-tight leading-tight text-gray-900 mb-4">
                Digital Documents
                <span className="text-blue-600 block mt-1">Management System</span>
              </h2>
              <p className="text-lg sm:text-xl leading-relaxed text-gray-600">
                A secure digital platform for students and faculty to request,
                approve, track, and receive academic documents online through a
                multi-level approval workflow.
              </p>
            </div>

            {/* Features Grid */}
            <div className="grid sm:grid-cols-2 gap-4">
              <Card className="group border-blue-100 hover:border-blue-300 bg-blue-50/50 hover:bg-blue-50/80 hover:-translate-y-1 hover:shadow-md transition-all duration-300 cursor-default">
                <CardContent className="p-6">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="w-10 h-10 shrink-0 bg-blue-100 group-hover:bg-blue-200 rounded-lg flex items-center justify-center transition-colors duration-300">
                      <svg
                        className="w-5 h-5 text-blue-600 doc-request-icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path
                          className="doc-page"
                          d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"
                        />
                        <polyline className="doc-fold" points="14 2 14 8 20 8" />
                        <line className="doc-line doc-line-1" x1="8" y1="13" x2="16" y2="13" />
                        <line className="doc-line doc-line-2" x1="8" y1="17" x2="14" y2="17" />
                        <line className="doc-line doc-line-3" x1="8" y1="9" x2="12" y2="9" />
                      </svg>
                    </div>
                    <h3 className="font-semibold text-gray-900">Document Requests</h3>
                  </div>
                  <p className="text-sm text-gray-600">
                    Apply for Bonafide, Attendance, and Recommendation certificates online
                  </p>
                </CardContent>
              </Card>

              <Card className="group border-green-100 hover:border-green-300 bg-green-50/50 hover:bg-green-50/80 hover:-translate-y-1 hover:shadow-md transition-all duration-300 cursor-default">
                <CardContent className="p-6">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="w-10 h-10 shrink-0 bg-green-100 group-hover:bg-green-200 rounded-lg flex items-center justify-center transition-colors duration-300">
                      <svg
                        className="w-5 h-5 text-green-600 approval-icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path className="node node-1" d="M17 21v-2a3 3 0 0 0-3-3H5a3 3 0 0 0-3 3v2" />
                        <circle className="node-head head-1" cx="9.5" cy="7" r="4" />
                        <path className="node node-2" d="M22 19v-1a3 3 0 0 0-3-3h-4" />
                        <circle className="node-head head-2" cx="18" cy="9" r="3" />
                        <path className="conn-line" d="M14 12h1" />
                        <path className="check-mark" d="M16 14l2 2 4-4" />
                      </svg>
                    </div>
                    <h3 className="font-semibold text-gray-900">Multi-Level Approval</h3>
                  </div>
                  <p className="text-sm text-gray-600">
                    Class Incharge and HOD approval workflow with email notifications
                  </p>
                </CardContent>
              </Card>

              <Card className="group border-purple-100 hover:border-purple-300 bg-purple-50/50 hover:bg-purple-50/80 hover:-translate-y-1 hover:shadow-md transition-all duration-300 cursor-default">
                <CardContent className="p-6">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="w-10 h-10 shrink-0 bg-purple-100 group-hover:bg-purple-200 rounded-lg flex items-center justify-center transition-colors duration-300">
                      <svg
                        className="w-5 h-5 text-purple-600 signature-icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path
                          className="shield-base"
                          d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                        />
                        <path
                          className="sig-draw"
                          d="M9.5 14.5c1-1 2-2.5 1-3.5s-2 .5 0 2 3-1.5 4-3"
                        />
                      </svg>
                    </div>
                    <h3 className="font-semibold text-gray-900">Digital Signatures</h3>
                  </div>
                  <p className="text-sm text-gray-600">
                    Secure certificates with digital signatures and QR code verification
                  </p>
                </CardContent>
              </Card>

              <Card className="group border-orange-100 hover:border-orange-300 bg-orange-50/50 hover:bg-orange-50/80 hover:-translate-y-1 hover:shadow-md transition-all duration-300 cursor-default">
                <CardContent className="p-6">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="w-10 h-10 shrink-0 bg-orange-100 group-hover:bg-orange-200 rounded-lg flex items-center justify-center transition-colors duration-300">
                      <svg
                        className="w-5 h-5 text-orange-600 tracking-icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <g className="cap-float">
                          <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.91a2 2 0 0 0 1.66 0z" />
                          <path d="M6 12v5c0 2 2 3 6 3s6-1 6-3v-5" />
                          <path d="M21.5 12v6" />
                        </g>
                        <circle
                          className="tracking-ping"
                          cx="12"
                          cy="18"
                          r="4"
                          stroke="currentColor"
                          strokeWidth="1"
                        />
                        <circle
                          className="tracking-ping delay-1"
                          cx="12"
                          cy="18"
                          r="4"
                          stroke="currentColor"
                          strokeWidth="1"
                        />
                      </svg>
                    </div>
                    <h3 className="font-semibold text-gray-900">Real-time Tracking</h3>
                  </div>
                  <p className="text-sm text-gray-600">
                    Track your request status and receive instant email notifications
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* College Info */}
            <Card className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-0 shadow-md">
              <CardContent className="p-6">
                <div className="flex items-center space-x-3 mb-4">
                  <Building2 className="w-6 h-6 shrink-0" />
                  <h3 className="text-lg font-semibold">
                    KDK College of Engineering, Nagpur
                  </h3>
                </div>
                <div className="space-y-2.5 text-blue-100">
                  <div className="flex items-center space-x-2.5">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span className="text-sm">
                      Great Nag Road, Nandanvan, Nagpur – 440024 (M.S.)
                    </span>
                  </div>
                  <div className="flex items-center space-x-2.5">
                    <Phone className="w-4 h-4 shrink-0" />
                    <span className="text-sm">0712-2711400</span>
                  </div>
                  <div className="flex items-center space-x-2.5">
                    <Mail className="w-4 h-4 shrink-0" />
                    <span className="text-sm">www.kdkce.edu.in</span>
                  </div>
                  <div className="pt-3 border-t border-blue-400/70 mt-3 space-y-1">
                    <p className="text-sm">Established: 1984</p>
                    <p className="text-sm">Affiliated to R.T.M. Nagpur University</p>
                    <p className="text-sm">NAAC Grade A | NBA Accredited</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Login Section */}
          <div className="lg:sticky lg:top-8 self-start">
            <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
              <CardHeader className="text-center pb-4">
                <CardTitle className="text-2xl font-bold text-gray-900">
                  Login to System
                </CardTitle>
                <CardDescription className="text-gray-600">
                  Access your dashboard to manage documents and requests
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Role Tab Selector (Arc UI SegmentedControl) */}
                <SegmentedControl
                  fullWidth
                  label="Select Login Role"
                  value={loginType}
                  onValueChange={handleTabChange}
                  options={[
                    { value: "student", label: "Student" },
                    { value: "faculty", label: "Faculty" },
                    { value: "admin", label: "Admin" },
                    { value: "register", label: "Register" },
                  ]}
                />

                {/* Dedicated Forgot / Reset Password Panel (never collides with login OTP!) */}
                {forgotStep ? (
                  renderForgotPanel()
                ) : (
                  <>
                    {/* Student Login */}
                    {loginType === "student" && (
                      <div key="tab-student" className="space-y-4 animate-tab-enter">
                        {renderMethodToggle()}

                        <form onSubmit={handlePasswordLogin} className="space-y-4">
                          <div className="space-y-2">
                            <Label htmlFor="student-id">Registration Number / Email</Label>
                            <Input
                              id="student-id"
                              name="identifier"
                              value={studentEmail}
                              onChange={(e) => setStudentEmail(e.target.value)}
                              placeholder="Enter your registration number or email"
                              className="h-11"
                              required
                              disabled={isStudentOtpActive}
                            />
                          </div>

                          <div className={`space-y-2 ${passwordShake ? "animate-shake" : ""}`}>
                            <Label htmlFor="student-password">Password</Label>
                            <div className="relative">
                              <Input
                                id="student-password"
                                name="password"
                                type={showLoginPassword ? "text" : "password"}
                                value={studentPassword}
                                onChange={(e) => {
                                  setStudentPassword(e.target.value);
                                  setPasswordError("");
                                }}
                                placeholder="Enter your password"
                                className={`h-11 pr-10 ${passwordError ? "ring-2 ring-red-400" : ""}`}
                                required
                                disabled={isStudentOtpActive}
                              />
                              <button
                                type="button"
                                onClick={() => setShowLoginPassword((prev) => !prev)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                              >
                                {showLoginPassword ? (
                                  <DoorOpen className="text-green-500 rotate-12" size={20} />
                                ) : (
                                  <DoorClosed className="text-gray-500" size={20} />
                                )}
                              </button>
                            </div>
                            {passwordError && (
                              <p className="text-sm text-red-600">{passwordError}</p>
                            )}
                          </div>

                          {error && (
                            <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md border border-red-100">
                              {error}
                            </div>
                          )}

                          {authMethod === "password" ? (
                            <Button
                              type="submit"
                              disabled={loading}
                              className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white"
                            >
                              {loading && (
                                <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                              )}
                              {loading ? "Signing in..." : "Login as Student"}
                            </Button>
                          ) : !isStudentOtpActive ? (
                            <Button
                              type="button"
                              className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white"
                              disabled={otpLoading}
                              onClick={() => handleSendOtp("student")}
                            >
                              {otpLoading && (
                                <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                              )}
                              {otpLoading ? "Sending OTP..." : "Send OTP"}
                            </Button>
                          ) : (
                            <div className="space-y-3 pt-1 animate-tab-enter">
                              <p className="text-xs text-gray-600 text-center">
                                Enter the 6-digit OTP sent to{" "}
                                <span className="font-semibold text-gray-800">{otpEmail}</span>
                              </p>
                              {renderOtpBoxes("student")}
                              <Button
                                type="button"
                                disabled={verifyLoading}
                                className="w-full h-11 bg-green-600 hover:bg-green-700 text-white"
                                onClick={handleVerifyOtp}
                              >
                                {verifyLoading ? "Verifying..." : "Verify OTP & Login"}
                              </Button>
                              <div className="flex gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  disabled={!canResend || otpLoading}
                                  className="flex-1 h-9 text-xs"
                                  onClick={() => handleSendOtp("student")}
                                >
                                  {canResend ? "Resend OTP" : `Resend in ${resendTimer}s`}
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  className="h-9 text-xs text-gray-600"
                                  onClick={resetLoginOtpState}
                                >
                                  Change Email
                                </Button>
                              </div>
                            </div>
                          )}
                        </form>
                      </div>
                    )}

                    {/* Faculty Login */}
                    {loginType === "faculty" && (
                      <div key="tab-faculty" className="space-y-4 animate-tab-enter">
                        {renderMethodToggle()}

                        <form onSubmit={handlePasswordLogin} className="space-y-4">
                          <div className="space-y-2">
                            <Label htmlFor="faculty-id">Faculty Email</Label>
                            <Input
                              id="faculty-id"
                              name="identifier"
                              value={facultyEmail}
                              onChange={(e) => setFacultyEmail(e.target.value)}
                              placeholder="Enter your email"
                              className="h-11"
                              required
                              disabled={isFacultyOtpActive}
                            />
                          </div>

                          <div className={`space-y-2 ${roleShake ? "animate-shake" : ""}`}>
                            <Label>Select Role</Label>
                            <select
                              value={facultyRole}
                              disabled={isFacultyOtpActive}
                              onChange={(e) => {
                                setFacultyRole(e.target.value);
                                setRoleError("");
                                resetLoginOtpState();
                              }}
                              className="w-full h-10 border border-gray-300 rounded-md px-3 text-sm text-gray-800 bg-white disabled:opacity-50"
                            >
                              <option value="class-incharge">Class Incharge</option>
                              <option value="hod">HOD</option>
                            </select>
                            {roleError && <p className="text-sm text-red-600">{roleError}</p>}
                          </div>

                          <div className={`space-y-2 ${passwordShake ? "animate-shake" : ""}`}>
                            <Label htmlFor="faculty-password">Password</Label>
                            <div className="relative">
                              <Input
                                id="faculty-password"
                                name="password"
                                type={showFacultyPassword ? "text" : "password"}
                                value={facultyPassword}
                                onChange={(e) => {
                                  setFacultyPassword(e.target.value);
                                  setPasswordError("");
                                }}
                                placeholder="Enter Password"
                                className="h-11 pr-10"
                                required
                                disabled={isFacultyOtpActive}
                              />
                              <button
                                type="button"
                                onClick={() => setShowFacultyPassword((prev) => !prev)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                              >
                                {showFacultyPassword ? (
                                  <DoorOpen className="text-green-500 rotate-12" size={20} />
                                ) : (
                                  <DoorClosed className="text-gray-500" size={20} />
                                )}
                              </button>
                            </div>
                            {passwordError && (
                              <p className="text-sm text-red-600">{passwordError}</p>
                            )}
                          </div>

                          {error && (
                            <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md border border-red-100">
                              {error}
                            </div>
                          )}

                          {authMethod === "password" ? (
                            <Button
                              type="submit"
                              disabled={loading}
                              className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white"
                            >
                              {loading && (
                                <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                              )}
                              {loading
                                ? "Signing in..."
                                : `Login as ${facultyRole === "hod" ? "HOD" : "Class Incharge"}`}
                            </Button>
                          ) : !isFacultyOtpActive ? (
                            <Button
                              type="button"
                              disabled={otpLoading}
                              className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white"
                              onClick={() => handleSendOtp("faculty")}
                            >
                              {otpLoading && (
                                <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                              )}
                              {otpLoading ? "Sending OTP..." : "Send OTP"}
                            </Button>
                          ) : (
                            <div className="space-y-3 pt-1 animate-tab-enter">
                              <p className="text-xs text-gray-600 text-center">
                                Enter the 6-digit OTP sent to{" "}
                                <span className="font-semibold text-gray-800">{otpEmail}</span>
                              </p>
                              {renderOtpBoxes("faculty")}
                              <Button
                                type="button"
                                disabled={verifyLoading}
                                className="w-full h-11 bg-green-600 hover:bg-green-700 text-white"
                                onClick={handleVerifyOtp}
                              >
                                {verifyLoading ? "Verifying..." : "Verify OTP & Login"}
                              </Button>
                              <div className="flex gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  disabled={!canResend || otpLoading}
                                  className="flex-1 h-9 text-xs"
                                  onClick={() => handleSendOtp("faculty")}
                                >
                                  {canResend ? "Resend OTP" : `Resend in ${resendTimer}s`}
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  className="h-9 text-xs text-gray-600"
                                  onClick={resetLoginOtpState}
                                >
                                  Change Email
                                </Button>
                              </div>
                            </div>
                          )}
                        </form>
                      </div>
                    )}

                    {/* Admin Login */}
                    {loginType === "admin" && (
                      <form
                        key="tab-admin"
                        onSubmit={handlePasswordLogin}
                        className="space-y-4 animate-tab-enter"
                      >
                        <div className="space-y-2">
                          <Label htmlFor="admin-id">Admin Email</Label>
                          <Input
                            id="admin-id"
                            name="identifier"
                            value={adminEmail}
                            onChange={(e) => setAdminEmail(e.target.value)}
                            placeholder="Enter your email"
                            className="h-11"
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="admin-password">Password</Label>
                          <div className="relative">
                            <Input
                              id="admin-password"
                              name="password"
                              type={showAdminPassword ? "text" : "password"}
                              value={adminPassword}
                              onChange={(e) => setAdminPassword(e.target.value)}
                              placeholder="Enter your password"
                              className="h-11 pr-10"
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowAdminPassword((prev) => !prev)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                            >
                              {showAdminPassword ? (
                                <DoorOpen className="text-green-500 rotate-12" size={20} />
                              ) : (
                                <DoorClosed className="text-gray-500" size={20} />
                              )}
                            </button>
                          </div>
                        </div>
                        {error && (
                          <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md border border-red-100">
                            {error}
                          </div>
                        )}
                        <Button
                          type="submit"
                          disabled={loading}
                          className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white"
                        >
                          {loading && (
                            <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          )}
                          {loading ? "Signing in..." : "Login as Admin"}
                        </Button>
                      </form>
                    )}

                    {/* Register */}
                    {loginType === "register" && (
                      registerOtpStep ? (
                        <form
                          key="tab-register-otp"
                          onSubmit={handleVerifyRegistrationOtp}
                          className="space-y-4 animate-tab-enter"
                        >
                          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-1.5">
                            <div className="flex items-center gap-2 text-sm font-semibold text-blue-800">
                              <Mail className="h-4 w-4 shrink-0" />
                              Verify Your Email Address
                            </div>
                            <p className="text-xs leading-relaxed text-blue-700">
                              We sent a 6-digit verification code to{" "}
                              <strong className="break-all">{registerPendingEmail}</strong>.
                              Enter it below to confirm this email belongs to you. Your account
                              is only saved to our database after verification.
                            </p>
                          </div>

                          <div className="space-y-2">
                            <Label htmlFor="register-otp">Verification Code (OTP)</Label>
                            <Input
                              id="register-otp"
                              inputMode="numeric"
                              maxLength={6}
                              autoComplete="one-time-code"
                              value={registerOtp}
                              onChange={(e) =>
                                setRegisterOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                              }
                              placeholder="Enter 6-digit code"
                              className="h-12 text-center text-lg font-mono font-semibold tracking-[0.4em]"
                              required
                              autoFocus
                            />
                            <p className="text-[11px] text-gray-500">
                              Code expires in 10 minutes. Check Spam/Junk if you don&apos;t see it.
                            </p>
                          </div>

                          <Button
                            type="submit"
                            loading={registerVerifying}
                            className="w-full h-11 bg-green-600 hover:bg-green-700 text-white"
                          >
                            Verify Email &amp; Complete Registration
                          </Button>

                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              disabled={registerResendTimer > 0 || loading}
                              onClick={handleResendRegistrationOtp}
                              className="flex-1 h-9 text-xs"
                            >
                              {registerResendTimer > 0
                                ? `Resend in ${registerResendTimer}s`
                                : loading
                                ? "Sending..."
                                : "Resend Code"}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={resetRegisterOtpState}
                              className="h-9 text-xs text-gray-600"
                            >
                              <ArrowLeft className="mr-1 h-3.5 w-3.5" />
                              Edit Details
                            </Button>
                          </div>
                        </form>
                      ) : (
                      <form
                        key="tab-register"
                        onSubmit={handleRegister}
                        className="space-y-4 animate-tab-enter"
                      >
                        {registerInfoNotice && (
                          <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-3 text-xs text-blue-900">
                            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-blue-600" />
                            <div className="space-y-1">
                              <p className="font-semibold">Email Verified — Pending Admin Approval</p>
                              <p className="leading-relaxed text-blue-800">{registerInfoNotice}</p>
                            </div>
                          </div>
                        )}
                        {domainNotice && (
                          <div className="flex items-start gap-2.5 rounded-xl border border-yellow-200 bg-yellow-50 px-3.5 py-3 text-xs text-yellow-900">
                            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-yellow-600" />
                            <div className="space-y-1">
                              <p className="font-semibold">Unverified Email Domain — Pending Review</p>
                              <p className="leading-relaxed text-yellow-800">{domainNotice}</p>
                            </div>
                          </div>
                        )}
                        <div className="space-y-2">
                          <Label>Name</Label>
                          <Input name="name" placeholder="Enter Name" required />
                        </div>
                        <div className="space-y-2">
                          <Label>Email</Label>
                          <Input
                            name="email"
                            type="email"
                            value={registerEmail}
                            onChange={(e) => {
                              setRegisterEmail(e.target.value);
                              if (domainNotice) setDomainNotice(null);
                            }}
                            placeholder="Enter Email"
                            required
                          />
                          {!domainPolicy.allowAll && domainPolicy.allowedDomains.length > 0 && (() => {
                            const atIdx = registerEmail.lastIndexOf("@");
                            const typedDomain =
                              atIdx >= 0 && atIdx < registerEmail.length - 1
                                ? registerEmail.slice(atIdx + 1).trim().toLowerCase()
                                : "";
                            const isUnverifiedTyped =
                              typedDomain &&
                              typedDomain.includes(".") &&
                              !domainPolicy.allowedDomains.includes(typedDomain);
                            return isUnverifiedTyped ? (
                              <div className="flex items-start gap-2 rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-[11px] text-yellow-800">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-yellow-600" />
                                <span>
                                  <strong>@{typedDomain}</strong> is not a verified domain. You can still submit — your request will go to the Admin Panel, and you should contact the Admin or College Department for verification.
                                </span>
                              </div>
                            ) : (
                              <p className="text-[11px] text-gray-500">
                                Verified domains:{" "}
                                <span className="font-medium text-blue-600">
                                  {domainPolicy.allowedDomains.map((d) => `@${d}`).join(", ")}
                                </span>
                              </p>
                            );
                          })()}
                        </div>
                        <div className="space-y-2">
                          <Label>Password</Label>
                          <div className="relative">
                            <Input
                              name="password"
                              type={showRegisterPassword ? "text" : "password"}
                              placeholder="Enter Password"
                              required
                              className="pr-10"
                            />
                            <button
                              type="button"
                              onClick={() => setShowRegisterPassword((prev) => !prev)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                            >
                              {showRegisterPassword ? (
                                <DoorOpen className="text-green-500 rotate-12" size={20} />
                              ) : (
                                <DoorClosed className="text-gray-500" size={20} />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label className="font-normal text-sm">Role</Label>
                            <select
                              className="w-full h-10 border border-gray-300 rounded-md px-2 text-sm text-gray-700 bg-white mt-1"
                              value={registerRole}
                              onChange={(e) => {
                                setRegisterRole(e.target.value);
                                setSection("");
                              }}
                            >
                              <option value="STUDENT">Student</option>
                              <option value="CLASS_INCHARGE">Class Incharge</option>
                              <option value="HOD">HOD</option>
                            </select>
                          </div>
                        </div>

                        {(registerRole === "CLASS_INCHARGE" || registerRole === "HOD") && (
                          <div className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-800">
                            <strong>Admin Verification Required:</strong> Newly registered{" "}
                            {registerRole === "HOD" ? "HOD" : "Class Incharge"} accounts must be
                            verified by the Administrator before they can approve student requests.
                            You will be notified by email once verified.
                          </div>
                        )}

                        {(registerRole === "CLASS_INCHARGE" || registerRole === "HOD") && (
                          <div>
                            <Label className="font-normal text-sm">Branch</Label>
                            <select
                              name="branch"
                              required
                              className="w-full h-10 border border-gray-300 rounded-md px-2 text-sm text-gray-700 bg-white mt-1"
                              value={branch}
                              onChange={(e) => setBranch(e.target.value)}
                            >
                              <option value="">Select Branch</option>
                              <option value="Computer Science and Engineering">
                                Computer Science and Engineering (CSE)
                              </option>
                              <option value="Artificial Intelligence and Data Science">
                                Artificial Intelligence and Data Science (AIDS)
                              </option>
                              <option value="Information Technology">
                                Information Technology (IT)
                              </option>
                              <option value="Electrical Engineering">
                                Electrical Engineering (EE)
                              </option>
                              <option value="Mechanical Engineering">
                                Mechanical Engineering (ME)
                              </option>
                              <option value="Civil Engineering">
                                Civil Engineering (CE)
                              </option>
                            </select>
                          </div>
                        )}

                        {registerRole === "STUDENT" && (
                          <>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <Label>Course</Label>
                                <select
                                  name="course"
                                  value={course}
                                  onChange={(e) => {
                                    setCourse(e.target.value);
                                    if (e.target.value !== "B.Tech" && e.target.value !== "M.Tech") {
                                      setBranch("");
                                    }
                                  }}
                                  className="w-full h-10 border border-gray-300 rounded-md px-2 text-sm text-gray-700 bg-white mt-1"
                                  required
                                >
                                  <option value="">Select Course</option>
                                  <option value="B.Tech">B.Tech</option>
                                  <option value="BCA">BCA</option>
                                  <option value="BCOM">BCOM</option>
                                  <option value="BBA">BBA</option>
                                  <option value="MCA">MCA</option>
                                  <option value="MBA">MBA</option>
                                  <option value="M.Tech">M.Tech</option>
                                </select>
                              </div>
                              <div>
                                <Label>Year of Study</Label>
                                <select
                                  name="yearOfStudy"
                                  className="w-full h-10 border border-gray-300 rounded-md px-2 text-sm text-gray-700 bg-white mt-1"
                                  required
                                >
                                  <option value="">Select Year</option>
                                  <option value="1st Year">1st Year</option>
                                  <option value="2nd Year">2nd Year</option>
                                  <option value="3rd Year">3rd Year</option>
                                  <option value="4th Year">4th Year</option>
                                </select>
                              </div>
                            </div>
                            {(course === "B.Tech" || course === "M.Tech") && (
                              <div className="animate-tab-enter">
                                <Label className="font-normal text-sm">Branch</Label>
                                <select
                                  name="branch"
                                  required
                                  className="w-full h-10 border border-gray-300 rounded-md px-2 text-sm text-gray-700 bg-white mt-1"
                                  value={branch}
                                  onChange={(e) => setBranch(e.target.value)}
                                >
                                  <option value="">Select Branch</option>
                                  <option value="Computer Science and Engineering">
                                    Computer Science and Engineering (CSE)
                                  </option>
                                  <option value="Artificial Intelligence and Data Science">
                                    Artificial Intelligence and Data Science (AIDS)
                                  </option>
                                  <option value="Information Technology">
                                    Information Technology (IT)
                                  </option>
                                  <option value="Electrical Engineering">
                                    Electrical Engineering (EE)
                                  </option>
                                  <option value="Mechanical Engineering">
                                    Mechanical Engineering (ME)
                                  </option>
                                  <option value="Civil Engineering">
                                    Civil Engineering (CE)
                                  </option>
                                </select>
                              </div>
                            )}
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <Label>College ID</Label>
                                <Input
                                  name="collegeId"
                                  placeholder="e.g. KF12XYZ0123"
                                  maxLength={20}
                                  required
                                  className="mt-1"
                                />
                              </div>
                              <div>
                                <Label>Roll Number</Label>
                                <Input
                                  name="rollNumber"
                                  placeholder="e.g. 001"
                                  maxLength={20}
                                  required
                                  className="mt-1"
                                />
                              </div>
                            </div>
                            <div>
                              <Label>Section</Label>
                              <select
                                name="section"
                                className="w-full h-10 border border-gray-300 rounded-md px-2 text-sm text-gray-700 bg-white mt-1"
                                value={section}
                                onChange={(e) => setSection(e.target.value)}
                                required
                              >
                                <option value="">Select Section</option>
                                <option value="A">A</option>
                                <option value="B">B</option>
                                <option value="C">C</option>
                                <option value="D">D</option>
                              </select>
                            </div>
                          </>
                        )}

                        {registerRole === "CLASS_INCHARGE" && (
                          <>
                            <div>
                              <Label>Employee ID</Label>
                              <Input
                                name="employeeId"
                                placeholder="Enter Employee ID"
                                required
                                className="mt-1"
                              />
                            </div>
                            <div>
                              <Label>Section</Label>
                              <select
                                name="section"
                                className="w-full h-10 border border-gray-300 rounded-md px-2 text-sm text-gray-700 bg-white mt-1"
                                value={section}
                                onChange={(e) => setSection(e.target.value)}
                                required
                              >
                                <option value="">Select Section</option>
                                <option value="A">A</option>
                                <option value="B">B</option>
                                <option value="C">C</option>
                                <option value="D">D</option>
                              </select>
                            </div>
                          </>
                        )}

                        {registerRole === "HOD" && (
                          <div>
                            <Label>Employee ID</Label>
                            <Input
                              name="employeeId"
                              placeholder="Enter Employee ID"
                              required
                              className="mt-1"
                            />
                          </div>
                        )}

                        <Button
                          type="submit"
                          loading={loading}
                          className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                          disabled={loading}
                        >
                          Send Verification Code
                        </Button>
                      </form>
                      )
                    )}
                  </>
                )}

                {/* Additional Links */}
                <div className="text-center space-y-2 pt-4 border-t">
                  <p className="text-sm text-gray-600">Need help? Contact Support</p>
                  <div className="flex justify-center space-x-4 text-xs">
                    {!forgotStep && (
                      <>
                        <button
                          type="button"
                          className="text-blue-600 hover:underline cursor-pointer"
                          onClick={() => {
                            resetLoginOtpState();
                            resetForgotState();
                            setError(null);
                            if (loginType === "student") setResetEmail(studentEmail);
                            else if (loginType === "faculty") setResetEmail(facultyEmail);
                            else if (loginType === "admin") setResetEmail(adminEmail);
                            setForgotStep(true);
                          }}
                        >
                          Forgot Password?
                        </button>
                        <span className="text-gray-300">|</span>
                      </>
                    )}
                    <button
                      type="button"
                      className="text-blue-600 hover:underline cursor-pointer"
                      onClick={() => navigate("/support")}
                    >
                      Contact Support
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <div className="mt-6 grid grid-cols-3 gap-4">
              <Card className="text-center p-4 shadow-sm border border-gray-200 bg-white">
                <div className="text-2xl font-bold text-blue-600">
                  {statsLoading ? "..." : stats.students.toLocaleString()}
                </div>
                <div className="text-xs text-gray-600 mt-1">Active Students</div>
              </Card>
              <Card className="text-center p-4 shadow-sm border border-gray-200 bg-white">
                <div className="text-2xl font-bold text-green-600">
                  {statsLoading ? "..." : stats.faculty.toLocaleString()}
                </div>
                <div className="text-xs text-gray-600 mt-1">Faculty Members</div>
              </Card>
              <Card className="text-center p-4 shadow-sm border border-gray-200 bg-white">
                <div className="text-2xl font-bold text-purple-600">
                  {statsLoading ? "..." : stats.documents.toLocaleString()}
                </div>
                <div className="text-xs text-gray-600 mt-1">Documents Issued</div>
              </Card>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-white mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center">
            <p className="text-gray-400">
              © {new Date().getFullYear()} KDK College of Engineering, Nagpur. All rights reserved.
            </p>
            <p className="text-sm text-gray-500 mt-2">
              CollegeDocs | Secure • Efficient • Paperless
            </p>
            <div className="mt-8 flex flex-col items-center gap-2">
              <span className="text-xs text-gray-400">Developed by Tushar Ingale</span>
              <div className="flex items-center gap-4">
                <a
                  href="https://www.linkedin.com/in/tushar-ingale/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Tushar Ingale LinkedIn"
                  className="hover:text-blue-400 transition-colors"
                >
                  <Linkedin className="w-5 h-5" />
                </a>
                <a
                  href="https://github.com/iyumtush"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Tushar Ingale GitHub"
                  className="hover:text-gray-300 transition-colors"
                >
                  <Github className="w-5 h-5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
