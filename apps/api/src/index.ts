import { serve } from "@hono/node-server";
import { app } from "./app";
import { env } from "./env";

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`INKJETPRINT API listening on http://localhost:${info.port} (${env.APP_ENV})`);
});
