import { getSessionCookieName, getSessionCookieOptions } from "./_core/cookies";
import { getRecentScanRuns, recordScanRun } from "./db";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { runNmap, scanInputSchema } from "./scan";
import { z } from "zod";

const scanRecordSchema = z.object({
  tool: z.enum(["nmap", "masscan"]),
  profile: z.string().min(1).max(32),
  target: z.string().min(1).max(253),
  status: z.enum(["completed", "failed", "unavailable"]),
  durationMs: z.number().int().min(0).max(300_000),
  hostsFound: z.number().int().min(0).max(1_000_000).default(0),
  portsFound: z.number().int().min(0).max(1_000_000).default(0),
  message: z.string().max(2_000),
  outputPreview: z.string().max(20_000).optional(),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(getSessionCookieName(ctx.req), {
        ...cookieOptions,
        maxAge: -1,
      });
      return { success: true } as const;
    }),
  }),
  scans: router({
    run: publicProcedure.input(scanInputSchema).mutation(async ({ ctx, input }) => {
      const result = await runNmap(input.target, input.profile);
      await recordScanRun({
        userOpenId: ctx.user?.openId ?? null,
        tool: "nmap",
        profile: result.profile,
        target: result.target,
        status: result.status,
        durationMs: result.durationMs,
        hostsFound: result.hosts.length,
        portsFound: result.hosts.reduce((sum, host) => sum + host.ports.length, 0),
        message: result.message,
      });
      return result;
    }),
    record: publicProcedure.input(scanRecordSchema).mutation(({ ctx, input }) =>
      recordScanRun({ ...input, userOpenId: ctx.user?.openId ?? null }),
    ),
    history: publicProcedure.query(() => getRecentScanRuns()),
  }),
});

export type AppRouter = typeof appRouter;
