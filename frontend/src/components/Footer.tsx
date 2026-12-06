import React from "react";
import { ShieldCheck, ExternalLink } from "lucide-react";

interface FooterProps {
  className?: string;
}

export default function Footer({ className = "" }: FooterProps) {
  return (
    <footer
      className={`w-full border-t border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-[#0b0f19]/80 backdrop-blur-md transition-colors duration-300 ${className}`}
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-4 py-4 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:px-6 md:px-8">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#c8f135] text-[10px] font-black text-slate-950 shadow-sm shadow-[#c8f135]/25">
            AI
          </span>
          <span className="font-bold text-slate-800 dark:text-slate-200">
            SmartAttend OS
          </span>
          <span className="rounded-full border border-[#c8f135]/30 bg-[#c8f135]/10 px-2 py-0.5 text-[10px] font-bold text-[#65a30d] dark:text-[#c8f135]">
            v2.5
          </span>
          <span className="hidden md:inline text-slate-400 dark:text-slate-600">•</span>
          <span className="hidden md:inline">
            AI-Powered Facial Telemetry &amp; Attendance System
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <ShieldCheck size={14} />
            Biometric Secure
          </span>
          <a
            href="https://github.com/shekhar847/AI-Smart-Attendance-System"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300 hover:text-[#65a30d] dark:hover:text-[#c8f135] transition-colors"
          >
            GitHub <ExternalLink size={12} />
          </a>
          <span className="text-slate-500 dark:text-slate-400">
            Crafted with ♥ by{" "}
            <span className="font-bold text-[#65a30d] dark:text-[#c8f135]">
              Mr. Shekhar Kumar
            </span>
          </span>
        </div>
      </div>
    </footer>
  );
}
