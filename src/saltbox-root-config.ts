import type { BaseCustomProps } from "@saltbox/saltbox-frontend-common";
import { registerApplication, start } from "single-spa";

import { containerTracker } from "./container-tracker";
import type { DiscoveryConfig, SaltboxModuleExports } from "./host-contract";
import { authStore } from "./store/auth-store";
import { localeStore } from "./store/locale-store";
import { createMenuLayoutPort, menuStore } from "./store/menu-store";
import { pluginsStore } from "./store/plugins-store";

const handleChunkLoadError = (message: string) => {
  if (
    !/Loading chunk .* failed|ChunkLoadError|Failed to fetch dynamically imported module/i.test(
      message
    )
  ) {
    return;
  }
  const key = "sbx_chunk_reload_ts";
  const last = Number(sessionStorage.getItem(key) ?? 0);
  if (Date.now() - last > 10_000) {
    sessionStorage.setItem(key, String(Date.now()));
    window.location.reload();
  }
};
const getRejectionMessage = (reason: unknown) => {
  if (typeof reason === "string") return reason;
  if (
    typeof reason === "object" &&
    reason !== null &&
    "message" in reason &&
    typeof reason.message === "string"
  ) {
    return reason.message;
  }
  return "";
};

window.addEventListener("error", (event) => {
  handleChunkLoadError(event.message || "");
});
window.addEventListener("unhandledrejection", (event) => {
  handleChunkLoadError(getRejectionMessage(event.reason));
});

const menuLayoutPort = createMenuLayoutPort(menuStore);

let saltboxMainConfig: DiscoveryConfig | undefined;
let saltboxBaseUrl = "/static/base/index.js";
let saltboxDiscoveryUrl = "/api/discovery/config";
const saltboxGatewayUrl = "/static/gateway";

if (DEVELOPMENT && CONFIGURATION) {
  if (CONFIGURATION.saltboxMainConfig) {
    saltboxMainConfig = CONFIGURATION.saltboxMainConfig;
  }
  if (CONFIGURATION.saltboxBaseUrl) {
    saltboxBaseUrl = CONFIGURATION.saltboxBaseUrl;
  }
  if (CONFIGURATION.saltboxDiscoveryUrl) {
    saltboxDiscoveryUrl = CONFIGURATION.saltboxDiscoveryUrl;
  }
}

const loadBase = (
  baseFrontendUrl: string,
  saltboxDiscoveryUrl: string,
  mainConfig: DiscoveryConfig | undefined
) => {
  registerApplication({
    name: "saltbox-frontend-base",
    app: () =>
      import(
        /* webpackIgnore: true */
        baseFrontendUrl
      ),
    customProps: {
      menuStore,
      authStore,
      localeStore,
    } satisfies BaseCustomProps,
    activeWhen: ["/"],
  });
  start({
    urlRerouteOnly: true,
  });
  if (mainConfig) {
    authStore.setUserConfig(mainConfig.auth_config);
    void loadModules(mainConfig);
    return;
  }
  void fetch(saltboxDiscoveryUrl)
    .then((response) => {
      return response.json() as Promise<DiscoveryConfig>;
    })
    .then((config) => {
      authStore.setUserConfig(config.auth_config);
      config.services.unshift({
        service_name: "gateway",
        url: saltboxGatewayUrl,
        env: {
          api_base_path: "",
          ws_server_url: null,
        },
      });
      void loadModules(config);
    });
};

const loadModules = async (mainConfig: DiscoveryConfig) => {
  menuStore.setModulesLoading(true);
  const FRONTEND_DISABLED_MODULES = new Set(["inventory"]);
  const availableServices = mainConfig.services.filter(
    (service) =>
      service.is_available !== false && !FRONTEND_DISABLED_MODULES.has(service.service_name)
  );

  const moduleLoadPromises = availableServices.map((module) =>
    (
      import(
        /* webpackIgnore: true */
        module.url + "/index.js"
      ) as Promise<SaltboxModuleExports>
    )
      .then(async (impotedModule) => {
        if (impotedModule.saltboxModule.path) {
          menuStore.addAvailableModuleRoute(impotedModule.saltboxModule.path);
        }
        if (impotedModule.saltboxModule.fullBleed && impotedModule.saltboxModule.path) {
          menuStore.addFullBleedModuleRoute(impotedModule.saltboxModule.path);
        }
        if (impotedModule.saltboxModule.settingsConfig) {
          [impotedModule.saltboxModule.settingsConfig].flat().forEach((settingsItem) => {
            menuStore.addSettingsItem(settingsItem);
          });
        }
        if (impotedModule.saltboxModule.menuConfig) {
          menuStore.addMenuItem(impotedModule.saltboxModule.menuConfig);
        }
        if (impotedModule.saltboxModule.plugins) {
          pluginsStore.addPlugins(impotedModule.saltboxModule.plugins);
        }
        if (impotedModule.saltboxModule.init) {
          await impotedModule.saltboxModule.init(
            authStore,
            availableServices,
            localeStore,
            pluginsStore,
            menuLayoutPort
          );
        }
        await containerTracker.waitForContainer("app-container");
        registerApplication({
          name: impotedModule.saltboxModule.name,
          app: impotedModule.saltboxModule.singleSpaLifecycle,
          activeWhen: [impotedModule.saltboxModule.path],
        });
      })
      .catch((error: unknown) => {
        console.error("Failed to wait for app container:", error);
      })
  );

  await Promise.allSettled(moduleLoadPromises);
  menuStore.setModulesLoading(false);
  menuStore.resolveLayoutWithoutLoader();
};

loadBase(saltboxBaseUrl, saltboxDiscoveryUrl, saltboxMainConfig);
