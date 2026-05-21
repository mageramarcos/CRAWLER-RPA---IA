import type { IHTTPClient } from "@adapters/IHTTPClient";
import { logger } from "@utils/logger";

const BASE_URL = "https://books.toscrape.com";
const CATALOGUE_URL = `${BASE_URL}/catalogue`;
const USER_AGENT = "BooksScraper/1.0 (Trainee Challenge; +https://github.com/books-scraper)";
const REQUEST_DELAY_MS = parseInt(process.env.REQUEST_DELAY_MS ?? "1000", 10);
const MAX_RETRIES = 3;

async function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FetchHTTPClient implements IHTTPClient {
  getBaseURL(): string {
    return BASE_URL;
  }

  getCatalogueURL(): string {
    return CATALOGUE_URL;
  }

  async fetchHTML(url: string, retries = MAX_RETRIES): Promise<string> {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const response = await fetch(url, {
          headers: {
            "User-Agent": USER_AGENT,
            Accept: "text/html",
          },
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.text();
      } catch (error) {
        logger.warn(`Fetch attempt ${attempt}/${retries} failed for ${url}`, error);
        if (attempt === retries) {
          throw new Error(`Failed to fetch ${url} after ${retries} attempts`);
        }
        await delay(REQUEST_DELAY_MS * attempt);
      }
    }

    throw new Error("Unreachable");
  }

  async fetchPage(pageNumber: number): Promise<string> {
    if (pageNumber === 1) {
      return this.fetchHTML(`${BASE_URL}/index.html`);
    }
    return this.fetchHTML(`${CATALOGUE_URL}/page-${pageNumber}.html`);
  }

  async delayBetweenRequests(): Promise<void> {
    await delay(REQUEST_DELAY_MS);
  }
}
