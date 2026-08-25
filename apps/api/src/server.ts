import { app } from "./app";
import { env } from "./config/env";
import { prisma } from "@sahidukkaan/database";

const server = app.listen(env.PORT, () => {
  console.log(`🚀 SahiDukkaan API running at http://localhost:${env.PORT}`);
  console.log(`   Health check: http://localhost:${env.PORT}/health`);
});

async function shutdown(signal: string) {
  console.log(`\n${signal} received — shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    console.log("Closed out remaining connections.");
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
