import { DashboardWorkspace } from "@/components/dashboard/DashboardWorkspace";
import { fetchBootstrap } from "@/lib/catalogFallback";

export default async function HomePage() {
  const bootstrap = await fetchBootstrap();
  return <DashboardWorkspace bootstrap={bootstrap} />;
}
