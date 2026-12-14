import type { Metadata } from "next";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { getServerAdminSession } from "@/lib/server-admin";

export const metadata: Metadata = {
  title: "Admin Login | CTTC FUNDS",
  description: "Sign in to access the CTTC FUNDS Administrator Management Panel.",
};

async function AdminLoginGate() {
  await io();
  const session = await getServerAdminSession();
  if (session) {
    redirect("/admin/dashboard");
  }
  return <AdminLoginForm />;
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<AdminLoginForm />}>
      <AdminLoginGate />
    </Suspense>
  );
}
