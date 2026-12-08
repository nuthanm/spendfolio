import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShellWithModules } from "@/components/AppShellWithModules";
import { getEnabledModules } from "@/lib/actions/modules";
import { getBabyData } from "@/lib/actions/baby";
import { BabyPageClient } from "@/components/baby/BabyPageClient";

export default async function BabyPage({
  searchParams,
}: {
  searchParams?: Promise<{ id?: string }>;
}) {
  const enabled = await getEnabledModules();
  if (!enabled.includes("baby")) {
    redirect("/account");
  }

  const params = (await searchParams) ?? {};
  const data = await getBabyData(params.id);

  return (
    <AppShellWithModules
      title="Baby"
      subtitle="Birth details, education fund for every class, insurance cover, marriage and retirement — planned with inflation and tracked in one dashboard."
      enabledModules={enabled}
    >
      <Suspense fallback={<p className="font-mono text-sm text-ink-soft">Loading baby planner…</p>}>
        <BabyPageClient initialData={data} />
      </Suspense>
    </AppShellWithModules>
  );
}
