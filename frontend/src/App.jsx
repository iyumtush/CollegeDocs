import React, { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Toaster, toast } from "sonner";
import HomePage from "./pages/HomePage";
import StudentDashboardPage from "./pages/StudentDashboardPage";
import FacultyDashboardPage from "./pages/FacultyDashboardPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import SupportPage from "./pages/SupportPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import { useTheme } from "./components/ThemeProvider";

export default function App() {
  const { theme } = useTheme();
  useEffect(() => {
    const handleOnline = () => {
      toast.dismiss();
      toast.success("Internet connection restored", {
        description: "You are back online",
      });
    };

    const handleOffline = () => {
      toast.dismiss();
      toast.error("No internet connection", {
        description: "You are currently offline",
      });
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/student/dashboard" element={<StudentDashboardPage />} />
        <Route path="/faculty/dashboard" element={<FacultyDashboardPage />} />
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <Toaster
        theme={theme}
        position="top-center"
        richColors
        closeButton
        expand
        visibleToasts={1}
        toastOptions={{
          duration: 2000,
          classNames: {
            toast: "rounded-2xl border border-gray-200 shadow-xl backdrop-blur-md",
            title: "font-semibold text-sm",
            description: "text-xs text-gray-500",
            success: "bg-green-50 text-green-900 border-green-200",
            error: "bg-red-50 text-red-900 border-red-200",
            warning: "bg-yellow-50 text-yellow-900 border-yellow-200",
            info: "bg-blue-50 text-blue-900 border-blue-200",
          },
        }}
      />
    </div>
  );
}
