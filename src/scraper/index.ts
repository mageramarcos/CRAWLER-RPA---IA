import { loadEnv } from "@utils/env";
import { logger } from "@utils/logger";
import { FetchHTTPClient } from "@adapters/implementations/FetchHTTPClient";
import { CheerioHTMLParser } from "@adapters/implementations/CheerioHTMLParser";
import { FileBooksRepository } from "@repositories/implementations/FileBooksRepository";
import { PostgresBooksRepository } from "@repositories/implementations/PostgresBooksRepository";
import { ScrapeCatalog } from "@use-cases/scrape-catalog";

async function main(): Promise<void> {
  loadEnv();

  const httpClient = new FetchHTTPClient();
  const htmlParser = new CheerioHTMLParser();
  const fileRepo = new FileBooksRepository();

  const scrapeCatalog = new ScrapeCatalog(httpClient, htmlParser, fileRepo);
  const { result } = await scrapeCatalog.execute({});

  if (process.env.DATABASE_URL) {
    try {
      const postgresRepo = new PostgresBooksRepository();
      await postgresRepo.save(result.books, result);
      await postgresRepo.close();
    } catch (error) {
      logger.warn("PostgreSQL persistence failed, files saved anyway", error);
    }
  }
}

main().catch((error) => {
  logger.error("Scraper failed", error);
  process.exit(1);
});
