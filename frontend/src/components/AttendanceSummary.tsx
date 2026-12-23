"use client";

import { useEffect, useState } from "react";
import { getDashboard } from "../api/dashboardApi";
import { Users, PieChart, UserCheck, UserX } from "lucide-react";
import { DashboardStats } from "../types";

export default function AttendanceSummary() {
  const [stats, setStats] = useState<DashboardStats>({
    students: 0,
    teachers: 0,
    present: 0,
    absent: 0,
  });

  const loadData = async () => {
    try {
      const res = await getDashboard();
      if (res.data) {
        setStats(res.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const totalStudents = stats.students;
  const present = stats.present;
  const absent = Math.max(0, stats.absent);

  const percentage =
    totalStudents > 0
      ? ((present / totalStudents) * 100).toFixed(1)
      : "0";

  return (
    <div className="rounded-3xl glass-card p-7 shadow-xl border border-white/40 dark:border-slate-800/80 transition-all duration-300">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-1">
        <PieChart size={15} /> Status Overview
      </div>
      <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
        Today's Summary
      </h2>

      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-100/70 dark:bg-slate-800/50 border border-slate-200/50 dark:border-slate-700/50">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#b45309]/15 text-[#b45309] dark:text-[#fbbf24]">
              <Users size={18} />
            </div>
            <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              Total Enrolled
            </span>
          </div>
          <span className="text-base font-bold text-slate-900 dark:text-white">
            {totalStudents}
          </span>
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-500/10 dark:bg-emerald-950/30 border border-emerald-500/20">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <UserCheck size={18} />
            </div>
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Present Today
            </span>
          </div>
          <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
            {present}
          </span>
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-rose-500/10 dark:bg-rose-950/30 border border-rose-500/20">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400">
              <UserX size={18} />
            </div>
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Absent Today
            </span>
          </div>
          <span className="text-base font-bold text-rose-600 dark:text-rose-400">
            {absent}
          </span>
        </div>
      </div>

      <div className="mt-6 pt-5 border-t border-slate-200/60 dark:border-slate-800/60">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Attendance Rate
          </span>
          <span className="text-sm font-extrabold text-[#b45309] dark:text-[#fbbf24]">
            {percentage}%
          </span>
        </div>
        <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#b45309] transition-all duration-500"
            style={{ width: `${Math.min(100, Math.max(0, Number(percentage)))}%` }}
          />
        </div>
      </div>
    </div>
  );
}
