import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Smart Attendance System",
  description: "Advanced AI Face Recognition & Attendance Management System",
  icons: {
    icon: "/favicon.svg?v=5",
    shortcut: "/favicon.svg?v=5",
    apple: "/favicon.svg?v=5",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const storedTheme = localStorage.getItem('theme_mode');
                if (storedTheme === 'dark') {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }
              } catch (_) {}
            `,
          }}
        />
      </head>
      <body className="bg-[#fffbea] dark:bg-[#090d16] text-slate-900 dark:text-slate-100 min-h-screen selection:bg-amber-500/30 selection:text-amber-900 dark:selection:text-amber-200">
        {children}
      </body>
    </html>
  );
}
