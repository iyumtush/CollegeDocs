import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Upload, Mail, User, MessageSquare } from "lucide-react";
import { apiUrl } from "../api/client";
import ThemeToggle from "../components/ThemeToggle";

export default function SupportPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", title: "", description: "" });
  const [loading, setLoading] = useState(false);
  const [screenshot, setScreenshot] = useState(null);

  const handleSubmit = async () => {
    try {
      setLoading(true);
      let screenshotUrl = "";

      if (screenshot) {
        const uploadData = new FormData();
        uploadData.append("file", screenshot);
        const uploadResponse = await fetch(apiUrl("/api/upload"), {
          method: "POST",
          body: uploadData,
        });
        const uploadResult = await uploadResponse.json();
        if (uploadResult.success) {
          screenshotUrl = uploadResult.url;
        }
      }

      const response = await fetch(apiUrl("/api/support"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, screenshotUrl }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to submit request");
      }

      toast.success("Support request submitted successfully");
      setForm({ name: "", email: "", title: "", description: "" });
      setScreenshot(null);
    } catch (error) {
      toast.error(error.message || "Failed to submit support request");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4 sm:p-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4 sm:mb-6">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-blue-600 hover:text-blue-800 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <ThemeToggle />
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-5 sm:p-8 border border-gray-200 animate-fade-up">
          <h1 className="text-2xl sm:text-3xl font-bold text-center text-gray-900 mb-2">
            Contact Support
          </h1>
          <p className="text-sm sm:text-base text-center text-gray-600 mb-6 sm:mb-8">
            Facing an issue? Submit your problem and our team will review it.
          </p>

          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium mb-2">Name</label>
              <div className="relative">
                <User className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg pl-10 pr-4 py-3"
                  placeholder="Enter your name"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg pl-12 pr-4 py-3"
                  placeholder="Enter your email"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Issue Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-4 py-3"
                placeholder="Briefly describe the issue"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Issue Description</label>
              <div className="relative">
                <MessageSquare className="absolute left-3 top-4 w-5 h-5 text-gray-400" />
                <textarea
                  rows={5}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg pl-12 pr-4 py-3"
                  placeholder="Explain the issue in detail"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Upload Screenshot</label>
              <label className="flex items-center justify-center gap-2 border-2 border-dashed border-gray-300 rounded-xl p-6 cursor-pointer hover:bg-gray-50">
                <Upload className="w-5 h-5" />
                <span>Choose Screenshot</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) setScreenshot(e.target.files[0]);
                  }}
                />
              </label>
              {screenshot && (
                <p className="text-sm text-green-600 mt-2">Selected: {screenshot.name}</p>
              )}
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-xl cursor-pointer"
            >
              {loading ? "Submitting..." : "Submit Support Request"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
