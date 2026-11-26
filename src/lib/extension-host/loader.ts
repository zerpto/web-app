/**
 * The Module Federation host. Browser only. Shares the app's own instances of the contract's
 * libraries with every remote (see `@zerpto/ui`'s README) and loads a remote's `./Routes`.
 */
import * as headlessUi from "@headlessui/react";
import { createInstance, type ModuleFederation } from "@module-federation/runtime";
import * as zerptoUi from "@zerpto/ui";
import type { ExtensionRoutesModule } from "@zerpto/ui/extension";
import { SHARED_DEPENDENCIES, type SharedDependency } from "@zerpto/ui/federation";
import uiPackage from "@zerpto/ui/package.json";
import * as React from "react";
import * as ReactDom from "react-dom";
import * as ReactDomClient from "react-dom/client";
import * as jsxDevRuntime from "react/jsx-dev-runtime";
import * as jsxRuntime from "react/jsx-runtime";
import type { ExtensionRemoteRef } from "@/lib/extension-routes";

/** Keep in step with `package.json`; the package doesn't export its own version. */
const HEADLESS_UI_VERSION = "2.2.10";

/** A remote that answers neither way must not leave the page loading for ever. */
const LOAD_TIMEOUT_MS = 20_000;

// Next's React is a canary (`19.3.0-canary-…`), which no `^19.2.0` range accepts as it stands.
const reactVersion = React.version.split("-")[0];

const provided: Record<SharedDependency, { version: string; module: object }> = {
  react: { version: reactVersion, module: React },
  "react/jsx-runtime": { version: reactVersion, module: jsxRuntime },
  "react/jsx-dev-runtime": { version: reactVersion, module: jsxDevRuntime },
  "react-dom": { version: reactVersion, module: ReactDom },
  "react-dom/client": { version: reactVersion, module: ReactDomClient },
  "@headlessui/react": { version: HEADLESS_UI_VERSION, module: headlessUi },
  "@zerpto/ui": { version: uiPackage.version, module: zerptoUi },
};

let host: ModuleFederation | undefined;

function getHost() {
  host ??= createInstance({
    // Not a possible remote name: extension keys have no leading underscore.
    name: "__zerpto_host",
    remotes: [],
    // Use what the app has already loaded, whatever newer copy a remote might carry.
    shareStrategy: "loaded-first",
    shared: Object.fromEntries(
      Object.entries(provided).map(([name, { version, module }]) => [
        name,
        {
          version,
          scope: "default",
          lib: () => module,
          shareConfig: {
            singleton: true,
            requiredVersion: SHARED_DEPENDENCIES[name as SharedDependency],
          },
        },
      ]),
    ),
  });
  return host;
}

export type ExtensionComponent = ExtensionRoutesModule["default"];

/** The remote's URL as last registered, by remote name. */
const registered = new Map<string, string>();
const loaded = new Map<string, ExtensionComponent>();
const loading = new Map<string, Promise<ExtensionComponent>>();

const cacheKey = ({ name, entry, expose }: ExtensionRemoteRef) => `${name} ${entry} ${expose}`;

/** The component if it has been loaded before, so a revisit renders at once. */
export function loadedExtension(remote: ExtensionRemoteRef) {
  return loaded.get(cacheKey(remote));
}

/** Drops what is cached of a remote, so the next load fetches it again. */
export function forgetExtension(remote: ExtensionRemoteRef) {
  loaded.delete(cacheKey(remote));
  loading.delete(cacheKey(remote));
  registered.delete(remote.name);
}

async function load(remote: ExtensionRemoteRef) {
  const instance = getHost();
  if (registered.get(remote.name) !== remote.entry) {
    // `force` replaces an earlier registration and clears what the runtime cached for it.
    const known = instance.options.remotes.some((other) => other.name === remote.name);
    instance.registerRemotes([{ name: remote.name, entry: remote.entry }], { force: known });
    registered.set(remote.name, remote.entry);
  }
  const exposed = await instance.loadRemote<ExtensionRoutesModule>(
    `${remote.name}/${remote.expose.replace(/^\.\//, "")}`,
  );
  const component: unknown = exposed?.default;
  // A function, or an object for `memo` and `lazy` components.
  if (typeof component !== "function" && typeof component !== "object") {
    throw new Error(`Extension "${remote.key}": ${remote.expose} has no default component.`);
  }
  if (!component) throw new Error(`Extension "${remote.key}": ${remote.expose} is empty.`);
  return component as ExtensionComponent;
}

export function loadExtension(remote: ExtensionRemoteRef): Promise<ExtensionComponent> {
  const key = cacheKey(remote);
  const ready = loaded.get(key);
  if (ready) return Promise.resolve(ready);

  let pending = loading.get(key);
  if (!pending) {
    let timer: ReturnType<typeof setTimeout>;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`Extension "${remote.key}" took too long to load.`)),
        LOAD_TIMEOUT_MS,
      );
    });
    pending = Promise.race([load(remote), timeout])
      .then((component) => {
        loaded.set(key, component);
        return component;
      })
      .catch((error: unknown) => {
        forgetExtension(remote);
        throw error;
      })
      .finally(() => {
        clearTimeout(timer);
        loading.delete(key);
      });
    loading.set(key, pending);
  }
  return pending;
}
