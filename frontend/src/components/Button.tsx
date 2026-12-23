import React, { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export default function Button({ children, className = "", ...props }: ButtonProps) {
  return (
    <button
      className={`w-full rounded-xl bg-gradient-to-r from-[#d97706] to-[#b45309] py-3 font-bold text-white shadow-md shadow-amber-500/20 transition-all duration-300 hover:from-[#b45309] hover:to-[#92400e] hover:shadow-lg hover:shadow-amber-500/30 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
