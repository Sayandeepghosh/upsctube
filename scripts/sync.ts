import "dotenv/config";
import { db } from "../lib/db";
import { sources, synchronize, expire } from "../lib/importer";
async function run() {
  try {
    if (!process.argv.includes("--purge-only")) {
      for (const source of await sources()) {
        const log = await synchronize(source.kind, source.id);
        console.log(
          log.source,
          log.status,
          log.errorMessage ??
            log.videosAdded + " new, " + log.videosUpdated + " updated",
        );
        if (log.errorMessage) {
          process.exitCode = 1;
          if (/quota exhausted|YOUTUBE_API_KEY/.test(log.errorMessage)) break;
        }
      }
    }
  } finally {
    console.log("Expired records removed", await expire());
  }
}
run().finally(() => db.$disconnect());
