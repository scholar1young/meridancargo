export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { ensureSetup } = await import("./lib/seed");
      await ensureSetup();
    } catch (e) {
      console.error("[setup] bootstrap failed", e);
    }
  }
}
