/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useSyncExternalStore } from "react";

const isSafeServiceWorkerContext = (): boolean =>
  typeof window !== "undefined" &&
  typeof document !== "undefined" &&
  window.isSecureContext &&
  "serviceWorker" in navigator;

const subscribeOnlineStatus = (onStoreChange: () => void): (() => void) => {
  if (typeof window === "undefined") {
    return () => {
      // No-op in SSR
    };
  }
  const controller = new AbortController();
  const { signal } = controller;

  window.addEventListener("online", onStoreChange, { signal });
  window.addEventListener("offline", onStoreChange, { signal });

  return () => controller.abort();
};

const getOnlineSnapshot = (): boolean =>
  typeof navigator === "undefined" ? true : navigator.onLine;

const getOnlineServerSnapshot = (): boolean => true;

/**
 * Registers the application Service Worker once the document has finished loading.
 */
export const registerAppServiceWorker = (): void => {
  if (!isSafeServiceWorkerContext()) {
    return;
  }

  const startRegistration = (): void => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    navigator.serviceWorker.register(swUrl).catch(() => {
      // SW registration may be blocked by browser privacy settings or unsupported in dev/preview
    });
  };

  if (document.readyState === "complete") {
    startRegistration();
  } else {
    window.addEventListener("load", startRegistration, { once: true });
  }
};

/**
 * Subscribes to browser online/offline connectivity state via `useSyncExternalStore`.
 */
export const useOnlineStatus = (): boolean =>
  useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getOnlineServerSnapshot
  );
