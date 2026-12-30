interface PartyConfig {
  readonly supabaseUrl?: string;
  readonly supabaseKey?: string;
  readonly liveUrl?: string;
  readonly midnight: string;
}

declare global {
  interface Window {
    /** Written by public/config.js, so the addresses can change without a new build. */
    readonly PDA_CONFIG: PartyConfig;
  }
}

export const config: PartyConfig = window.PDA_CONFIG;
export const midnight = new Date(config.midnight).getTime();
