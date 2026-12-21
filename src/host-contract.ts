import type {
  DiscoveryService as CommonDiscoveryService,
  SaltboxModule as CommonSaltboxModule,
  SaltboxModuleExports as CommonSaltboxModuleExports,
} from "@saltbox/saltbox-frontend-common";
import type { UserManagerSettings } from "oidc-client-ts";
import type { Application } from "single-spa";

import type { MenuItem } from "./store/menu-store";

/** Сервис из ответа discovery. Поля `url` и `is_available` нужны только хосту. */
export interface HostDiscoveryService extends CommonDiscoveryService {
  url: string;
  is_available?: boolean;
}

export interface DiscoveryConfig {
  auth_config: UserManagerSettings;
  services: HostDiscoveryService[];
}

export type SaltboxModule = CommonSaltboxModule<Application, MenuItem>;

export type SaltboxModuleExports = CommonSaltboxModuleExports<Application, MenuItem>;
