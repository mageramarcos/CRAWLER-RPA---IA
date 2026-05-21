import joi from "joi";

import validator from "@utils/validator";
import { BadRequestException } from "@utils/exceptions";
import { IUseCase } from "@utils/use_cases";
import type { IHTTPClient } from "@adapters/IHTTPClient";
import type { IHTMLParser } from "@adapters/IHTMLParser";
import type { IBooksRepository } from "@repositories/IBooksRepository";
import type { IBook, IScrapeResult } from "@entities/IBook";
import { logger } from "@utils/logger";

export type ScrapeCatalogRequest = Record<string, never>;

export type ScrapeCatalogResponse = {
  result: IScrapeResult;
};

export class ScrapeCatalog
  implements IUseCase<ScrapeCatalogRequest, ScrapeCatalogResponse>
{
  constructor(
    private readonly httpClient: IHTTPClient,
    private readonly htmlParser: IHTMLParser,
    private readonly booksRepository: IBooksRepository
  ) {}

  async execute(_data: ScrapeCatalogRequest): Promise<ScrapeCatalogResponse> {
    logger.info("Starting books.toscrape.com scraper");

    const maxPages = parseInt(process.env.SCRAPE_MAX_PAGES ?? "0", 10);

    const firstPageHTML = await this.httpClient.fetchPage(1);
    const detectedPages = this.htmlParser.getTotalPages(firstPageHTML);
    const totalPages = maxPages > 0 ? Math.min(maxPages, detectedPages) : detectedPages;
    logger.info(`Detected ${detectedPages} pages, scraping ${totalPages} pages`);

    const allBooks: IBook[] = [];
    let currentPage = 1;

    const firstPageBooks = this.htmlParser.parseBooks(firstPageHTML);
    allBooks.push(...firstPageBooks);
    logger.info(`Page 1/${totalPages}: ${firstPageBooks.length} books`);

    while (currentPage < totalPages) {
      const hasNext = this.htmlParser.hasNextPage(
        await this.httpClient.fetchPage(currentPage)
      );
      if (!hasNext) break;

      currentPage++;
      await this.httpClient.delayBetweenRequests();

      const html = await this.httpClient.fetchPage(currentPage);
      const pageBooks = this.htmlParser.parseBooks(html);
      allBooks.push(...pageBooks);
      logger.info(`Page ${currentPage}/${totalPages}: ${pageBooks.length} books`);
    }

    const result: IScrapeResult = {
      books: allBooks,
      totalPages,
      totalBooks: allBooks.length,
      scrapedAt: new Date().toISOString(),
    };

    await this.booksRepository.save(allBooks, result);

    const avgPrice =
      allBooks.reduce((sum, b) => sum + b.price, 0) / allBooks.length;

    logger.info("Scraping complete", {
      totalBooks: result.totalBooks,
      totalPages: result.totalPages,
      averagePrice: avgPrice.toFixed(2),
    });

    return { result };
  }

  async validate(): Promise<ScrapeCatalogRequest> {
    const schema = joi.object<ScrapeCatalogRequest>({});
    const validated = await validator(schema, {});
    if (!validated.isValid) {
      throw new BadRequestException({
        error_code: "INVALID_SCRAPE_REQUEST",
        error_description: validated.error,
      });
    }
    return validated.data;
  }
}
