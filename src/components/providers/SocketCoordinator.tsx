"use client";

import { useEffect } from "react";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { tradeInsightSockets } from "@/services/tradeInsightSocket";
import { useAuthStore } from "@/stores/authStore";

export function SocketCoordinator() {
  const accessToken = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    publicMarketSocket.start();
    return () => {
      publicMarketSocket.stop();
    };
  }, []);

  useEffect(() => {
    tradeInsightSockets.syncWithSession(accessToken);
  }, [accessToken]);

  return null;
}
