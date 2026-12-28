"use client";

import { useState } from "react";
import type { PlatformBootstrap } from "@/types/platform";
import { useAuthStore } from "@/stores/authStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { CommandDeck } from "@/components/dashboard/CommandDeck";
import { ToolsCatalog } from "@/components/dashboard/ToolsCatalog";
import { AutoTraderDrawer } from "@/components/trading/AutoTraderDrawer";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

export function DashboardWorkspace({ bootstrap }: { bootstrap: PlatformBootstrap }) {
  const [traderDrawerOpen, setTraderDrawerOpen] = useState(false);
  const user = useAuthStore((s) => s.user);

  return (
    <WorkspaceShell
      announcements={bootstrap.announcements}
      onMobileTradeClick={() => (user ? setTraderDrawerOpen(true) : undefined)}
    >
      {({ openConnectModal }) => (
        <>
          <CommandDeck
            defaultStake={bootstrap.default_stake}
            defaultTakeProfit={bootstrap.default_take_profit}
            defaultStopLoss={bootstrap.default_stop_loss}
            onLaunchClick={() => (user ? setTraderDrawerOpen(true) : openConnectModal())}
          />

          <TradeJournalPanel />

          <ToolsCatalog tools={bootstrap.tools} />

          <AutoTraderDrawer
            open={traderDrawerOpen}
            onClose={() => setTraderDrawerOpen(false)}
            defaultStake={bootstrap.default_stake}
            defaultTakeProfit={bootstrap.default_take_profit}
            defaultStopLoss={bootstrap.default_stop_loss}
          />
        </>
      )}
    </WorkspaceShell>
  );
}
