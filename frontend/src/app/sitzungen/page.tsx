"use client";
import { useAuth } from "@/contexts/AuthContext";
import { MeineSitzungen } from "@/components/sitzung/MeineSitzungen";

export default function SitzungenSeite() {
  const { auth, ready } = useAuth();
  if (!ready) return null;
  if (auth?.role !== "teacher" && auth?.role !== "admin") {
    return <div className="page"><p className="text-sm text-muted">Diese Seite ist für Lehrkräfte.</p></div>;
  }
  return <MeineSitzungen />;
}
