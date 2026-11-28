import { Suspense } from "react";
import DashboardClient from "./DashboardClient";
import { AppShell } from "@/components/AppShell";
import { HomeSkeleton } from "@/components/ui";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Home">
          <HomeSkeleton />
        </AppShell>
      }
    >
      <DashboardClient />
    </Suspense>
  );
}
