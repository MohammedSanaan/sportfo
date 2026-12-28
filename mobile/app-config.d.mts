export interface AppConfig {
  origin: string;
  host: string;
  insecure: boolean;
  appId: string;
  allowedHosts: string[];
  version: string;
  buildNumber: number;
  push: boolean;
}
export function buildNumberFor(version: string): number;
export function readAppConfig(env?: Record<string, string | undefined>, version?: string): AppConfig;
