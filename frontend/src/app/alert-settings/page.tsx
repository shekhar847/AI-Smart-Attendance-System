"use client";

import { useState, useEffect } from "react";
import {
  BellRing,
  Clock,
  Key,
  CheckCircle2,
  AlertTriangle,
  Play,
  RefreshCw,
  Search,
  Smartphone,
  ShieldCheck,
  X,
  MessageSquare,
  Send,
  Mail,
} from "lucide-react";

import ProtectedRoute from "../../components/ProtectedRoute";
import DashboardLayout from "../../layouts/DashboardLayout";
import PageTitle from "../../components/PageTitle";
import Button from "../../components/Button";

import {
  getAlertSettings,
  updateAlertSettings,
  triggerAlertsNow,
  cronTickAlerts,
  testSendAlert,
  getAlertLogs,
} from "../../api/alertApi";
import { AlertSettingsData, AlertLog } from "../../types";

const PROVIDER_OPTIONS = [
  {
    id: "mock",
    title: "Demo Simulator",
    desc: "Test logs only (no real SMS)",
  },
  {
    id: "twilio",
    title: "Twilio Cloud",
    desc: "Real SMS & WhatsApp",
  },
  {
    id: "fast2sms",
    title: "Fast2SMS",
    desc: "Indian SMS Gateway",
  },
  {
    id: "email",
    title: "Email (SMTP)",
    desc: "Free Gmail / SMTP alerts",
  },
];

export default function AlertSettingsPage() {
  const [settings, setSettings] = useState<AlertSettingsData>({
    enabled: true,
    cutoff_time: "09:00",
    provider: "mock",
    account_sid: "",
    auth_token: "",
    from_number: "",
    api_key: "",
    smtp_host: "smtp.gmail.com",
    smtp_port: 587,
    smtp_email: "",
    smtp_password: "",
    email_subject: "Attendance Alert: {student_name} Marked Absent",
    message_template:
      "Dear Parent, your child {student_name} (Roll: {roll}) is marked ABSENT today ({date}). Please contact administration if unexpected.",
  });

  const [logs, setLogs] = useState<AlertLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [searchFilter, setSearchFilter] = useState("");

  // Test Modal
  const [showTestModal, setShowTestModal] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [testChannel, setTestChannel] = useState("sms");
  const [testSubject, setTestSubject] = useState("");
  const [testCustomMsg, setTestCustomMsg] = useState("");
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [settingsRes, logsRes] = await Promise.all([
        getAlertSettings(),
        getAlertLogs(),
      ]);
      if (settingsRes.data) setSettings(settingsRes.data);
      if (logsRes.data) setLogs(logsRes.data || []);
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Failed to load alert settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(async () => {
      try {
        await cronTickAlerts().catch(() => {});
        const logsRes = await getAlertLogs();
        if (logsRes.data) setLogs(logsRes.data);
      } catch (_) {}
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg("");
    setErrorMsg("");
    try {
      await updateAlertSettings(settings);
      let msg = "Settings saved successfully!";
      if (settings.enabled) {
        try {
          const tickRes = await cronTickAlerts();
          if (tickRes.data?.alerts_sent > 0) {
            msg = `Settings saved & ${tickRes.data.alerts_sent} absent alert(s) dispatched immediately!`;
          }
          const logsRes = await getAlertLogs();
          if (logsRes.data) setLogs(logsRes.data);
        } catch (_) {}
      }
      setSuccessMsg(msg);
    } catch (err: any) {
      setErrorMsg(
        "Failed to save settings: " +
          (err.response?.data?.detail || err.message)
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTriggerNow = async () => {
    if (
      !confirm(
        "Check today's attendance and send alerts to all absent students' parents?"
      )
    )
      return;
    setTriggering(true);
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const res = await triggerAlertsNow();
      setSuccessMsg(res.data?.message || "Absence check completed!");
      await fetchData();
    } catch (err: any) {
      setErrorMsg(
        "Trigger failed: " + (err.response?.data?.detail || err.message)
      );
    } finally {
      setTriggering(false);
    }
  };

  const handleSendTest = async () => {
    if (!testPhone.trim()) {
      setTestResult(
        testChannel === "email"
          ? "[FAILED] Please enter a recipient email address."
          : "[FAILED] Please enter a recipient phone number."
      );
      return;
    }
    setTestLoading(true);
    setTestResult(null);
    try {
      // Persist current form mode & credentials before dispatching test so backend matches UI
      await updateAlertSettings(settings);
      const res = await testSendAlert({
        phone: testPhone,
        channel: testChannel,
        message: testCustomMsg || undefined,
        subject: testChannel === "email" && testSubject.trim() ? testSubject.trim() : undefined,
      });
      const statusStr = res.data?.status || "SENT";
      const detailStr =
        res.data?.detail || res.data?.message || "Test dispatched!";
      setTestResult(`[${statusStr}] ${detailStr}`);
      try {
        const logsRes = await getAlertLogs();
        if (logsRes.data) setLogs(logsRes.data);
      } catch (_) {}
    } catch (err: any) {
      setTestResult(
        "[FAILED] " + (err.response?.data?.detail || err.message)
      );
    } finally {
      setTestLoading(false);
    }
  };

  const filteredLogs = logs.filter((l) => {
    const phone = l.parent_phone || l.recipient_phone || "";
    return (
      l.student_name?.toLowerCase().includes(searchFilter.toLowerCase()) ||
      phone.includes(searchFilter)
    );
  });

  const sentCount = logs.filter((l) =>
    ["SENT", "SIMULATED"].includes((l.status || "").toUpperCase())
  ).length;
  const failedCount = logs.filter(
    (l) => (l.status || "").toUpperCase() === "FAILED"
  ).length;

  const activeProviderLabel =
    PROVIDER_OPTIONS.find((p) => p.id === settings.provider)?.title ||
    "Demo Simulator";

  return (
    <ProtectedRoute allowedRoles={["admin", "teacher"]}>
      <DashboardLayout>
        <PageTitle
          title="Parent Alerts & Notifications"
          subtitle="Send automatic SMS, WhatsApp, or Email alerts to parents when a student is absent"
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setTestResult(null);
                setTestChannel(settings.provider === "email" ? "email" : "sms");
                setShowTestModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              <Smartphone size={15} className="text-[#65a30d] dark:text-[#a7d96b]" />
              Send Test Alert
            </button>
            <button
              type="button"
              onClick={handleTriggerNow}
              disabled={triggering}
              className="inline-flex items-center gap-2 rounded-xl bg-[#a7d96b] px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-[#a7d96b]/25 hover:bg-[#95c956] transition active:scale-95 disabled:opacity-60 cursor-pointer"
            >
              <Play size={15} />
              {triggering ? "Checking Absent..." : "Notify Absent Now"}
            </button>
          </div>
        </PageTitle>

        {/* Status Banners */}
        {successMsg && (
          <div className="mb-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-4 text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
            <CheckCircle2 size={18} className="shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 rounded-2xl bg-rose-500/10 border border-rose-500/20 p-4 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
            <AlertTriangle size={18} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Quick Status Overview Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="rounded-2xl glass-card border border-white/40 dark:border-slate-800/80 p-4 flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#a7d96b]/15 text-[#65a30d] dark:text-[#a7d96b]">
              <Clock size={18} />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Daily Auto-Check
              </p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {settings.enabled ? `On • ${settings.cutoff_time}` : "Paused"}
              </p>
            </div>
          </div>

          <div className="rounded-2xl glass-card border border-white/40 dark:border-slate-800/80 p-4 flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Send size={18} />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Active Gateway
              </p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {activeProviderLabel}
              </p>
            </div>
          </div>

          <div className="rounded-2xl glass-card border border-white/40 dark:border-slate-800/80 p-4 flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <MessageSquare size={18} />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Messages Logged
              </p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {sentCount} Sent{" "}
                {failedCount > 0 && (
                  <span className="text-rose-500 font-bold">
                    • {failedCount} Failed
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Unified Configuration Form */}
        <form
          onSubmit={handleSave}
          className="rounded-3xl glass-card border border-white/40 dark:border-slate-800/80 p-6 md:p-8 mb-8 space-y-6"
        >
          {/* Step 1: Mode & Schedule */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-5">
              <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-100/70 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#a7d96b] text-slate-950">
                    <BellRing size={17} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Automatic Daily Absence Alert
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Automatically message parents of absent students at cutoff time
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={(e) =>
                    setSettings({ ...settings, enabled: e.target.checked })
                  }
                  className="h-5 w-5 rounded accent-[#a7d96b] cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {PROVIDER_OPTIONS.map((opt) => {
                  const selected = settings.provider === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setSettings({ ...settings, provider: opt.id })
                      }
                      className={`rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                        selected
                          ? "border-[#a7d96b] bg-[#a7d96b]/15 shadow-sm"
                          : "border-slate-200 dark:border-slate-700/80 bg-white/60 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-600"
                      }`}
                    >
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {opt.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Daily Cutoff Time
                  </label>
                  <input
                    type="time"
                    value={settings.cutoff_time}
                    onChange={(e) =>
                      setSettings({ ...settings, cutoff_time: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-mono text-slate-800 dark:text-slate-100 outline-none focus:border-[#a7d96b]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-3">
                  {settings.provider === "email" && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Email Subject Line
                      </label>
                      <input
                        type="text"
                        value={settings.email_subject || ""}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            email_subject: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[#a7d96b]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Alert Message Template
                    </label>
                    <textarea
                      rows={2}
                      value={settings.message_template}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          message_template: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[#a7d96b] leading-relaxed"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Provider Credentials (Only shown when real gateway selected) */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 p-5 flex flex-col justify-between">
              {settings.provider === "mock" ? (
                <div className="flex flex-col items-start justify-center h-full space-y-3 py-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck size={20} />
                  </div>
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Demo Simulator Active
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    No API keys or SMS account required. Clicking{" "}
                    <strong>Send Test SMS</strong> or{" "}
                    <strong>Notify Absent Now</strong> records simulated alerts in
                    the table below.
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Want real delivery? Select{" "}
                    <strong>Email (SMTP)</strong>,{" "}
                    <strong>Twilio Cloud</strong>, or <strong>Fast2SMS</strong>{" "}
                    on the left.
                  </p>
                </div>
              ) : settings.provider === "email" ? (
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2">
                    <Mail size={16} className="text-[#65a30d] dark:text-[#a7d96b]" />
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Email (SMTP) Credentials
                    </h4>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    For Gmail, enter your Gmail address and a{" "}
                    <strong>16-character App Password</strong> (Google Account →
                    Security → App Passwords).
                  </p>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Sender Email Address
                    </label>
                    <input
                      type="email"
                      name="smtp_sender_email"
                      autoComplete="off"
                      value={settings.smtp_email || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, smtp_email: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      SMTP / Gmail App Password
                    </label>
                    <input
                      type="password"
                      name="smtp_app_password"
                      autoComplete="new-password"
                      value={settings.smtp_password || ""}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          smtp_password: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        SMTP Host
                      </label>
                      <input
                        type="text"
                        value={settings.smtp_host || "smtp.gmail.com"}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            smtp_host: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Port
                      </label>
                      <input
                        type="number"
                        value={settings.smtp_port || 587}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            smtp_port: Number(e.target.value) || 587,
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 outline-none"
                      />
                    </div>
                  </div>
                </div>
              ) : settings.provider === "fast2sms" ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Key size={16} className="text-amber-500" />
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Fast2SMS Credentials
                    </h4>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Paste your Fast2SMS API Authorization Key below, then click
                    Save Settings.
                  </p>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Fast2SMS API Key
                    </label>
                    <input
                      type="password"
                      name="fast2sms_api_key"
                      autoComplete="new-password"
                      value={settings.api_key || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, api_key: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2">
                    <Key size={16} className="text-amber-500" />
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Twilio Credentials
                    </h4>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Account SID (starts with AC...)
                    </label>
                    <input
                      type="text"
                      name="gateway_account_sid"
                      autoComplete="off"
                      value={settings.account_sid || ""}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          account_sid: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Auth Token
                    </label>
                    <input
                      type="password"
                      name="gateway_auth_token"
                      autoComplete="new-password"
                      value={settings.auth_token || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, auth_token: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Twilio Sender Number (e.g. +14155238886)
                    </label>
                    <input
                      type="text"
                      name="gateway_from_number"
                      autoComplete="off"
                      value={settings.from_number || ""}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          from_number: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-100 outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex justify-end">
            <Button type="submit" disabled={saving} className="sm:w-auto px-8">
              {saving ? "Saving Settings..." : "Save Settings"}
            </Button>
          </div>
        </form>

        {/* Dispatch History Table */}
        <div className="rounded-3xl glass-card border border-white/40 dark:border-slate-800/80 p-6 md:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Sent Alert History
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track every SMS, WhatsApp, or simulated alert sent from the system
              </p>
            </div>

            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Search student or phone..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2 pl-9 pr-3 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none"
                />
              </div>
              <button
                type="button"
                onClick={fetchData}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
                title="Refresh History"
              >
                <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 font-bold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="p-3.5 pl-6">Recipient</th>
                  <th className="p-3.5">Phone / Email</th>
                  <th className="p-3.5">Channel</th>
                  <th className="p-3.5">Message / Result</th>
                  <th className="p-3.5 pr-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredLogs.length > 0 ? (
                  filteredLogs.map((log) => {
                    const upperStatus = (log.status || "").toUpperCase();
                    const isSuccess = ["SENT", "SIMULATED"].includes(
                      upperStatus
                    );
                    return (
                      <tr
                        key={log.id}
                        className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
                      >
                        <td className="p-3.5 pl-6 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {log.student_name || `Student #${log.student_id}`}
                        </td>
                        <td className="p-3.5 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {log.parent_phone || log.recipient_phone || "—"}
                        </td>
                        <td className="p-3.5 uppercase font-bold text-[10px] text-[#65a30d] dark:text-[#a7d96b] whitespace-nowrap">
                          {log.channel}
                        </td>
                        <td
                          className="p-3.5 text-slate-600 dark:text-slate-300 max-w-md truncate"
                          title={log.message}
                        >
                          {log.message}
                        </td>
                        <td className="p-3.5 pr-6 text-right whitespace-nowrap">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                              isSuccess
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className="p-8 text-center text-slate-400"
                    >
                      No alerts sent yet. Click &ldquo;Send Test Alert&rdquo; above
                      to test.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Test Notification Modal */}
        {showTestModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
            <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0e1422] border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Send Test Notification
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Active Mode: {activeProviderLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTestModal(false)}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                {settings.provider === "mock" && (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3 text-xs font-semibold text-amber-700 dark:text-amber-300">
                    Demo Simulator is currently selected — real SMS/WhatsApp will NOT reach your phone. Close this popup and select <strong>Twilio Cloud</strong>, <strong>Fast2SMS</strong>, or <strong>Email (SMTP)</strong> first.
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Channel
                  </label>
                  <select
                    value={testChannel}
                    onChange={(e) => setTestChannel(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs text-slate-800 dark:text-slate-100 outline-none"
                  >
                    <option value="sms">SMS Text</option>
                    <option value="whatsapp">WhatsApp Message</option>
                    <option value="email">Email Message</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {testChannel === "email"
                      ? "Recipient Email Address *"
                      : "Recipient Phone Number *"}
                  </label>
                  <input
                    type={testChannel === "email" ? "email" : "tel"}
                    placeholder={
                      testChannel === "email"
                        ? "parent@gmail.com"
                        : "+919876543210"
                    }
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs text-slate-800 dark:text-slate-100 outline-none"
                  />
                </div>

                {testChannel === "email" && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Email Subject (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="Attendance Alert Test"
                      value={testSubject}
                      onChange={(e) => setTestSubject(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs text-slate-800 dark:text-slate-100 outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Custom Message (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={testCustomMsg}
                    onChange={(e) => setTestCustomMsg(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-xs text-slate-800 dark:text-slate-100 outline-none"
                  />
                </div>

                {testResult && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-bold ${
                      testResult.startsWith("[FAILED]")
                        ? "bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400"
                        : "bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {testResult}
                  </div>
                )}

                <div className="pt-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowTestModal(false)}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handleSendTest}
                    disabled={testLoading}
                    className="rounded-xl bg-[#a7d96b] px-5 py-2 text-xs font-bold text-slate-950 shadow-md shadow-[#a7d96b]/25 hover:bg-[#95c956] transition cursor-pointer"
                  >
                    {testLoading ? "Sending..." : "Send Test Now"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </DashboardLayout>
    </ProtectedRoute>
  );
}
