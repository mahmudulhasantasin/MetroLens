import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "MetroLens — See Your City. Improve Your City.",
  description:
    "AI-Powered Urban Intelligence Platform for road hazard reporting, ONNX pothole detection, and public OpenStreetMap visibility.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <AuthProvider>
          <Navbar />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
          <footer className="mt-12 border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
            <div className="mx-auto max-w-7xl px-4">
              MetroLens &middot; See Your City. Improve Your City. &middot; AGPL-3.0 Open Source &middot; Map tiles &copy; OpenStreetMap contributors &middot; AI pothole screening is advisory only.
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
