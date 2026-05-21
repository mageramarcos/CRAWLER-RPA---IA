import { chromium, type Browser } from "playwright";
import type { IBrowserClient, IBookDetail } from "@adapters/IBrowserClient";
import { logger } from "@utils/logger";

export class PlaywrightBrowserClient implements IBrowserClient {
  private browser: Browser | null = null;

  private async getBrowser(): Promise<Browser> {
    if (!this.browser) {
      this.browser = await chromium.launch({ headless: true });
    }
    return this.browser;
  }

  async scrapeDetailPage(url: string): Promise<IBookDetail | null> {
    const browser = await this.getBrowser();
    const context = await browser.newContext({
      userAgent: "BooksScraper/1.0 (Trainee Challenge; Playwright bonus)",
    });
    const page = await context.newPage();

    try {
      await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });

      const title = await page.$eval("h1", (el) => el.textContent?.trim() ?? "Unknown");
      const priceRaw = await page.$eval(".price_color", (el) => el.textContent?.trim() ?? "£0");
      const priceMatch = priceRaw.match(/^([£$€])(\d+\.?\d*)$/);
      const price = priceMatch ? parseFloat(priceMatch[2]) : 0;
      const currency = priceMatch?.[1] === "£" ? "GBP" : priceMatch?.[1] ?? "?";

      const ratingClass = await page.$eval(".star-rating", (el) => el.className);
      const ratingMatch = ratingClass.match(/star-rating\s+(\w+)/);
      const rating = ratingMatch
        ? ["One", "Two", "Three", "Four", "Five"].indexOf(ratingMatch[1]) + 1
        : 0;

      const availabilityText = await page.$eval(".availability", (el) => el.textContent?.trim() ?? "");
      const availabilityMatch = availabilityText.match(/(\d+)\s+available/);
      const availabilityQuantity = availabilityMatch ? parseInt(availabilityMatch[1], 10) : 0;

      const upc = await page
        .$eval("td:has-text('UPC') + td", (el) => el.textContent?.trim() ?? "")
        .catch(() => "N/A");
      const productType = await page
        .$eval("td:has-text('Product Type') + td", (el) => el.textContent?.trim() ?? "")
        .catch(() => "N/A");
      const description = await page
        .$eval("#product_description + p", (el) => el.textContent?.trim() ?? "")
        .catch(() => "No description available");
      const reviews = await page
        .$eval(".star-rating", (el) =>
          el.parentElement?.textContent?.match(/\d+/)
            ? parseInt(el.parentElement.textContent.match(/\d+/)![0], 10)
            : 0
        )
        .catch(() => 0);
      const thumbnail = await page
        .$eval(".thumbnail img", (el) => el.getAttribute("src") ?? "")
        .catch(() => "");

      return {
        title,
        price,
        currency,
        rating,
        availability: `In stock (${availabilityQuantity} available)`,
        availabilityQuantity,
        description,
        thumbnail,
        url,
        upc,
        productType,
        reviews,
        screenshot: `output/screenshots/${title.replace(/[^a-zA-Z0-9]/g, "_").substring(0, 50)}.png`,
      };
    } catch (error) {
      logger.error(`Playwright scrape failed for ${url}`, error);
      return null;
    } finally {
      await context.close();
    }
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}
