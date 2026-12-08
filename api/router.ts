import { authRouter } from "./auth-router";
import { mapRouter } from "./map-router";
import { createRouter, publicQuery } from "./middleware";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  map: mapRouter,
});

export type AppRouter = typeof appRouter;
