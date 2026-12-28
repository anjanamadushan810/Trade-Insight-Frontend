export interface BotCatalogItem {
  slug: string;
  name: string;
  tagline: string;
  category: "analyzers" | "multi-market" | "auto-traders" | "accumulators" | string;
  contract_type: string;
  badge?: string | null;
  risk_level: "low" | "medium" | "high" | string;
  route: string;
  icon_key: string;
}

export interface PlatformAnnouncement {
  id: number;
  title: string;
  summary: string;
  tag: string;
  target_route: string;
}

export interface PlatformBootstrap {
  platform_name: string;
  maintenance_mode: boolean;
  default_stake: number;
  max_stake: number;
  default_take_profit: number;
  default_stop_loss: number;
  deriv_public_ws_url: string;
  tools: BotCatalogItem[];
  announcements: PlatformAnnouncement[];
}
