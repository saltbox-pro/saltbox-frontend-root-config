import type { PluginsStoreApi } from "@saltbox/saltbox-frontend-common";
import { makeAutoObservable } from "mobx";

/** Типы слотов выводятся из контракта common, чтобы хост не дублировал реестр плагинов. */
type PluginsManifest = PluginsStoreApi["plugins"];
type PluginSlot = keyof PluginsManifest;

export class PluginsStore implements PluginsStoreApi {
  plugins: PluginsManifest = {};

  constructor() {
    makeAutoObservable(this);
  }

  /**
   * Итерация по ключам теряет связь «слот → тип его плагинов», поэтому внутри
   * цикла хранилище адресуется как слот → массив неизвестных плагинов.
   * Вход по-прежнему проверяется по PluginsManifest.
   */
  addPlugins(plugins: PluginsManifest) {
    const target: Partial<Record<PluginSlot, unknown[]>> = this.plugins;
    for (const slot of Object.keys(plugins) as PluginSlot[]) {
      const incoming: unknown[] | undefined = plugins[slot];
      if (!incoming) {
        continue;
      }
      target[slot] = [...(target[slot] ?? []), ...incoming];
    }
  }
}

export const pluginsStore = new PluginsStore();
