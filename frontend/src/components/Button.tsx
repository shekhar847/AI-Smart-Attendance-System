import React, { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export default function Button({ children, className = "", ...props }: ButtonProps) {
  return (
    <button
      className={`w-full rounded-xl bg-[#a7d96b] py-3 font-bold text-slate-950 shadow-md shadow-[#a7d96b]/20 transition-all duration-300 hover:bg-[#95c956] hover:shadow-lg hover:shadow-[#a7d96b]/30 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
