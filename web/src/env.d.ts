interface ImportMetaEnv {
  readonly PUBLIC_API_URL: string;
  readonly PUBLIC_USER_POOL_ID: string;
  readonly PUBLIC_USER_POOL_CLIENT_ID: string;
  readonly PUBLIC_REGION: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_DEMO_MODE?: string;
  readonly PUBLIC_DEMO_TOOLS?: string;
  readonly PUBLIC_LOCAL_AUTH?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
