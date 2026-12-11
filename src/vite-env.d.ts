interface ViteTypeOptions {
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DETECTOR_MOCK?: string;
  readonly VITE_HOME_CHALLENGE_FIXTURES?: string;
}
