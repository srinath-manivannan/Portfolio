/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Commit hash of this build; empty for a local build. Set in vite.config.ts. */
  readonly VITE_BUILD_COMMIT?: string;
}
