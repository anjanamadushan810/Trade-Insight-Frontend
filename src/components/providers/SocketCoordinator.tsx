"use client";

import { useEffect } from "react";
import { LOCAL_UI_SANDBOX_TOKEN } from "@/services/derivOAuth";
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
    tradeInsightSockets.syncWithSession(
      accessToken === LOCAL_UI_SANDBOX_TOKEN ? null : accessToken
    );
  }, [accessToken]);

  return null;
}
