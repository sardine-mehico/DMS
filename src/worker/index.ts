import "dotenv/config";
import cron from "node-cron";
import { logger } from "@/lib/logger";
import { getSettings } from "@/lib/settings";
import { scanInbox } from "./jobs/scanInbox";
import { sendReminders } from "./jobs/sendReminders";
import { markExpired } from "./jobs/markExpired";
import { startTelegramBot } from "./telegram";

async function main() {
  logger.info("DMS worker starting");

  let scanCron = "0 6,12,18,22 * * *";
  try {
    const s = await getSettings();
    scanCron = s.scan_cron ?? scanCron;
  } catch (err) {
    logger.warn(
      { err: (err as Error).message },
      "Could not load settings — using default scan cron",
    );
  }

  cron.schedule(scanCron, async () => {
    logger.info("Scan job triggered");
    try {
      await scanInbox();
    } catch (err) {
      logger.error({ err: (err as Error).message }, "Scan job failed");
    }
  });

  cron.schedule("0 8 * * *", async () => {
    logger.info("Daily reminder + expiry job triggered");
    try {
      await markExpired();
      await sendReminders();
    } catch (err) {
      logger.error({ err: (err as Error).message }, "Daily job failed");
    }
  });

  try {
    await startTelegramBot();
  } catch (err) {
    logger.error(
      { err: (err as Error).message },
      "Failed to start Telegram bot",
    );
  }

  logger.info({ scanCron }, "DMS worker ready");
}

main().catch((err) => {
  logger.fatal({ err: (err as Error).message }, "Worker crashed");
  process.exit(1);
});
