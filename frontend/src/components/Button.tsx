import React, { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export default function Button({ children, className = "", ...props }: ButtonProps) {
  return (
    <button
      className={`w-full rounded-xl bg-gradient-to-r from-[#06b6d4] to-[#0284c7] py-3 font-bold text-white shadow-md shadow-cyan-500/20 transition-all duration-300 hover:from-[#0891b2] hover:to-[#0369a1] hover:shadow-lg hover:shadow-cyan-500/30 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
