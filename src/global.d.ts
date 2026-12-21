import type { DiscoveryConfig } from "./host-contract";

declare global {
  const DEVELOPMENT: boolean;
  const PRODUCTION: boolean;

  const CONFIGURATION:
    | {
        saltboxBaseUrl?: string;
        saltboxMainConfig?: DiscoveryConfig;
        saltboxDiscoveryUrl?: string;
      }
    | undefined;
}
