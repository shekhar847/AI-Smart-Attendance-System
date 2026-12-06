"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  BellRing,
  ArrowRight,
  Sparkles,
} from "lucide-react";

import ProtectedRoute from "../../components/ProtectedRoute";
import DashboardLayout from "../../layouts/DashboardLayout";
import PageTitle from "../../components/PageTitle";
import Button from "../../components/Button";
import Input from "../../components/Input";
import ThemeToggle from "../../components/ThemeToggle";

import { changePassword } from "../../api/adminApi";

interface PasswordFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (val: string) => void;
  show: boolean;
  onToggleShow: () => void;
}

function PasswordField({
  label,
  placeholder,
  value,
  onChange,
  show,
  onToggleShow,
}: PasswordFieldProps) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <div className="relative">
        <Input
          type={show ? "text" : "password"}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          icon={Lock}
        />
        <button
          type="button"
          onClick={onToggleShow}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
          aria-label={show ? `Hide ${label}` : `Show ${label}`}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const [admin, setAdmin] = useState<any>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  useEffect(() => {
    const adminJson =
      localStorage.getItem("admin") || localStorage.getItem("user");
    if (adminJson) {
      try {
        const u = JSON.parse(adminJson);
        setAdmin(u);
        setName(u.name || "Administrator");
        setEmail(u.email || "");
      } catch (_) {}
    }
  }, []);

  const hasMinLength = newPassword.length >= 6;
  const hasMixedChars =
    /[A-Za-z]/.test(newPassword) && /[0-9!@#$%^&*]/.test(newPassword);
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;
  const strengthScore =
    (newPassword.length > 0 ? 1 : 0) +
    (hasMinLength ? 1 : 0) +
    (hasMixedChars ? 1 : 0);

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasMinLength) {
      setMessage({
        text: "New password must be at least 6 characters long",
        type: "error",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ text: "New passwords do not match", type: "error" });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      await changePassword({
        email: email || admin?.email,
        current_password: currentPassword,
        new_password: newPassword,
      });

      setMessage({ text: "Password changed successfully!", type: "success" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setMessage({
        text:
          err.response?.data?.detail || "Failed to update security credentials",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const initial = (name || email || "A").charAt(0).toUpperCase();

  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <DashboardLayout>
        <PageTitle
          title="Account & System Settings"
          subtitle="Manage your administrator profile, authentication security, and portal preferences"
        />

        {message && (
          <div
            className={`mb-6 flex items-center gap-2.5 rounded-2xl border p-4 text-xs font-bold ${
              message.type === "success"
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 size={18} className="shrink-0" />
            ) : (
              <AlertTriangle size={18} className="shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Identity & System Info */}
          <div className="lg:col-span-5 space-y-6">
            {/* Profile Hero Card */}
            <div className="rounded-3xl glass-card border border-white/40 dark:border-slate-800/80 p-6 md:p-7 space-y-6">
              <div className="flex items-center gap-4 pb-5 border-b border-slate-200/70 dark:border-slate-800/80">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#c8f135] to-[#a3e635] text-2xl font-black text-slate-950 shadow-lg shadow-[#c8f135]/25">
                  {initial}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
                      {name || "Administrator"}
                    </h3>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#c8f135]/30 bg-[#c8f135]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#65a30d] dark:text-[#c8f135]">
                      <ShieldCheck size={11} /> Admin
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                    {email || "No email loaded"}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Administrator Name
                  </label>
                  <Input
                    type="text"
                    value={name}
                    disabled
                    className="opacity-85 cursor-not-allowed bg-slate-100/80 dark:bg-slate-800/60"
                    icon={User}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Registered Email
                  </label>
                  <Input
                    type="email"
                    value={email}
                    disabled
                    className="opacity-85 cursor-not-allowed bg-slate-100/80 dark:bg-slate-800/60"
                    icon={Mail}
                  />
                </div>
              </div>
            </div>

            {/* System & Portal Preferences Card */}
            <div className="rounded-3xl glass-card border border-white/40 dark:border-slate-800/80 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#c8f135]/15 text-[#65a30d] dark:text-[#c8f135]">
                    <Cpu size={18} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      System Telemetry &amp; Theme
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Portal security &amp; appearance
                    </p>
                  </div>
                </div>
                <ThemeToggle />
              </div>

              <div className="space-y-2.5 pt-2 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-slate-100/70 dark:bg-slate-800/40 px-3.5 py-2.5 border border-slate-200/60 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">
                    Access Level
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    Super Admin (RBAC)
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-slate-100/70 dark:bg-slate-800/40 px-3.5 py-2.5 border border-slate-200/60 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">
                    Auth Encryption
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    JWT + Bcrypt
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-slate-100/70 dark:bg-slate-800/40 px-3.5 py-2.5 border border-slate-200/60 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">
                    Biometric Engine
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#65a30d] dark:text-[#c8f135]">
                    <Sparkles size={12} /> 128-d Neural Embeddings
                  </span>
                </div>
              </div>

              <Link
                href="/alert-settings"
                className="flex items-center justify-between rounded-2xl border border-[#c8f135]/25 bg-[#c8f135]/10 px-4 py-3 text-xs font-bold text-slate-900 dark:text-[#c8f135] hover:bg-[#c8f135]/20 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <BellRing size={15} /> Configure Parent Alert Settings
                </span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>

          {/* Right Column: Update Security Password */}
          <form
            onSubmit={handleSavePassword}
            className="lg:col-span-7 rounded-3xl glass-card border border-white/40 dark:border-slate-800/80 p-6 md:p-8 space-y-6"
          >
            <div className="flex items-center gap-3.5 pb-5 border-b border-slate-200/70 dark:border-slate-800/80">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#c8f135] text-slate-950 shadow-md shadow-[#c8f135]/25">
                <KeyRound size={20} />
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  Update Security Password
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Rotate your administrator password regularly to protect campus records
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <PasswordField
                label="Current Password"
                placeholder="Enter current password"
                value={currentPassword}
                onChange={setCurrentPassword}
                show={showCurrentPassword}
                onToggleShow={() => setShowCurrentPassword((prev) => !prev)}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <PasswordField
                  label="New Password"
                  placeholder="Minimum 6 characters"
                  value={newPassword}
                  onChange={setNewPassword}
                  show={showNewPassword}
                  onToggleShow={() => setShowNewPassword((prev) => !prev)}
                />

                <PasswordField
                  label="Confirm New Password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  show={showConfirmPassword}
                  onToggleShow={() => setShowConfirmPassword((prev) => !prev)}
                />
              </div>

              {/* Password Strength & Match Checklist */}
              <div className="rounded-2xl bg-slate-100/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-slate-600 dark:text-slate-300">
                    Password Strength
                  </span>
                  <span
                    className={
                      strengthScore === 3
                        ? "text-emerald-500"
                        : strengthScore === 2
                        ? "text-amber-500"
                        : "text-slate-400"
                    }
                  >
                    {strengthScore === 3
                      ? "Strong"
                      : strengthScore === 2
                      ? "Medium"
                      : strengthScore === 1
                      ? "Weak"
                      : "Not set"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[1, 2, 3].map((step) => (
                    <div
                      key={step}
                      className={`h-1.5 rounded-full transition-colors ${
                        strengthScore >= step
                          ? strengthScore === 3
                            ? "bg-emerald-500"
                            : strengthScore === 2
                            ? "bg-amber-500"
                            : "bg-rose-500"
                          : "bg-slate-200 dark:bg-slate-700"
                      }`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1.5 ${
                      hasMinLength
                        ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    <CheckCircle2 size={13} /> At least 6 characters
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 ${
                      hasMixedChars
                        ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    <CheckCircle2 size={13} /> Letters + numbers/symbols
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 ${
                      passwordsMatch
                        ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                        : confirmPassword.length > 0
                        ? "text-rose-500 font-semibold"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    <CheckCircle2 size={13} />
                    {confirmPassword.length > 0 && !passwordsMatch
                      ? "Passwords do not match"
                      : "Passwords match"}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="submit" disabled={loading} className="sm:w-auto px-8">
                {loading ? "Updating Password..." : "Save New Password"}
              </Button>
            </div>
          </form>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
