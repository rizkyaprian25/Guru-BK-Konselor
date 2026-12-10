"use client";

import { useEffect } from "react";

// Komponen pendaftaran Service Worker ringan agar PWA siap offline & Web Push
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch(() => {
        // Diamkan kegagalan registrasi SW di mode private browsing agar UI tetap berjalan normal
      });
  }, []);

  return null;
}
