import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var sankhyaPrisma: PrismaClient | undefined;
}

export const db =
  globalThis.sankhyaPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.sankhyaPrisma = db;
}
