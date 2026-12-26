export {};

declare global {
  interface Window {
    catnessDesktop?: {
      isDesktop: boolean;
      openExternal: (url: string) => Promise<{ ok: boolean; error?: string }>;
      getInfo: () => Promise<{ version: string; dataDir: string; configPath: string }>;
    };
  }
}
