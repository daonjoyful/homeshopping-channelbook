/// <reference types="astro/client" />
/// <reference types="@cloudflare/workers-types" />

type Runtime = import('@astrojs/cloudflare').Runtime<{
  HOMESHOPPING_KV?: KVNamespace;
  ADMIN_PASSWORD?: string;
  SITE_URL?: string;
  GA4_PROPERTY_ID?: string;
  GA4_SERVICE_ACCOUNT_JSON?: string;
}>;

declare namespace App {
  interface Locals extends Runtime {}
}
