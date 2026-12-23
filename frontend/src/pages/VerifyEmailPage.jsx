import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  Loader2,
  ArrowRight,
  MailCheck,
} from "lucide-react";
import { Button, Card, CardContent } from "../components/ui";
import { apiUrl } from "../api/client";
import ThemeToggle from "../components/ThemeToggle";

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const startedRef = useRef(false);

  const [state, setState] = useState("verifying"); // verifying | approved | pending_faculty | pending_domain | error
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [emailDomain, setEmailDomain] = useState("");

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const token = (searchParams.get("token") || "").trim();
    if (!token) {
      setState("error");
      setMessage("Verification link is missing or incomplete. Please register again.");
      return;
    }

    const verify = async () => {
      try {
        const res = await fetch(
          apiUrl(`/api/auth/register/verify-link?token=${encodeURIComponent(token)}`)
        );
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          setState("error");
          setMessage(
            data.message ||
              "This verification link is invalid or has expired (links expire after 5 minutes). Please register again."
          );
          return;
        }

        setEmail(data.email || "");
        setEmailDomain(data.emailDomain || "");
        setMessage(data.message || "Email verified successfully!");

        if (data.domainUnverified) {
          setState("pending_domain");
        } else if (data.verificationStatus === "PENDING") {
          setState("pending_faculty");
        } else {
          setState("approved");
        }
      } catch {
        setState("error");
        setMessage("Unable to reach the server to verify your email. Please try again.");
      }
    };

    verify();
  }, [searchParams]);

  const config = {
    verifying: {
      icon: <Loader2 className="h-8 w-8 animate-spin text-blue-600" />,
      iconBg: "bg-blue-50 border-blue-100",
      title: "Verifying Your Email...",
      accent: "text-blue-700",
      buttonLabel: null,
    },
    approved: {
      icon: <CheckCircle2 className="h-8 w-8 text-green-600" />,
      iconBg: "bg-green-50 border-green-100",
      title: "Email Verified & Account Active!",
      accent: "text-green-700",
      buttonLabel: "Proceed to Login",
    },
    pending_faculty: {
      icon: <ShieldCheck className="h-8 w-8 text-blue-600" />,
      iconBg: "bg-blue-50 border-blue-100",
      title: "Email Verified — Pending Admin Approval",
      accent: "text-blue-700",
      buttonLabel: "Go to Login",
    },
    pending_domain: {
      icon: <AlertTriangle className="h-8 w-8 text-yellow-600" />,
      iconBg: "bg-yellow-50 border-yellow-100",
      title: "Email Verified — Unverified Domain",
      accent: "text-yellow-800",
      buttonLabel: "Go to Home",
    },
    error: {
      icon: <XCircle className="h-8 w-8 text-red-600" />,
      iconBg: "bg-red-50 border-red-100",
      title: "Verification Link Expired or Invalid",
      accent: "text-red-700",
      buttonLabel: "Back to Registration",
    },
  }[state];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex flex-col">
      <header className="border-b border-gray-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <img
              src="/collegedocs-logo.png"
              alt="CollegeDocs Logo"
              className="w-9 h-9 object-contain"
            />
            <div>
              <h1 className="text-base font-bold text-gray-900 leading-tight">CollegeDocs</h1>
              <p className="text-[11px] font-medium text-blue-600">Email Verification</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <Card className="w-full max-w-md rounded-2xl border border-gray-200 bg-white shadow-xl animate-fade-up">
          <CardContent className="p-5 sm:p-8 text-center space-y-5">
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border ${config.iconBg}`}
            >
              {config.icon}
            </div>

            <div className="space-y-2">
              <h2 className={`text-xl font-bold ${config.accent}`}>{config.title}</h2>
              {email && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-700">
                  <MailCheck className="h-3.5 w-3.5 text-blue-600" />
                  {email}
                </div>
              )}
              <p className="text-sm leading-relaxed text-gray-600 pt-1">
                {state === "verifying"
                  ? "Confirming your email link and activating your CollegeDocs registration..."
                  : message}
              </p>
              {state === "pending_domain" && (
                <div className="rounded-xl border border-yellow-200 bg-yellow-50/80 p-3 text-xs text-yellow-800 text-left leading-relaxed">
                  <strong>Next Step:</strong> Because{" "}
                  <span className="font-mono font-semibold">
                    {emailDomain ? `@${emailDomain}` : "this domain"}
                  </span>{" "}
                  is not on the college&apos;s verified domain list, please contact the{" "}
                  <strong>Admin or your College Department</strong> for login and registration
                  verification.
                </div>
              )}
            </div>

            {config.buttonLabel && (
              <Button
                variant="primary"
                onClick={() => navigate("/", { replace: true })}
                className="w-full h-11 rounded-xl font-semibold"
              >
                {config.buttonLabel}
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
