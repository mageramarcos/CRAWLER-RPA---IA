import * as cheerio from "cheerio";
import type { AnyNode } from "domhandler";
import type { IHTMLParser } from "@adapters/IHTMLParser";
import type { IBook } from "@entities/IBook";

const RATING_MAP: Record<string, number> = {
  One: 1,
  Two: 2,
  Three: 3,
  Four: 4,
  Five: 5,
};

function parseRating(cssClass: string): number {
  for (const [word, stars] of Object.entries(RATING_MAP)) {
    if (cssClass.includes(word)) return stars;
  }
  return 0;
}

function parsePrice(priceText: string): { amount: number; currency: string } {
  const match = priceText.match(/^([£$€])(\d+\.?\d*)$/);
  if (!match) return { amount: 0, currency: "?" };
  return { amount: parseFloat(match[2]), currency: match[1] === "£" ? "GBP" : match[1] };
}

function parseBookElement(element: AnyNode, $: cheerio.CheerioAPI, baseURL: string, catalogueURL: string): IBook {
  const $el = $(element);

  const imageContainer = $el.find(".image_container a");
  const thumbnail = `${baseURL}/${imageContainer.find("img").attr("src") ?? ""}`;
  const bookUrl = `${catalogueURL}/${imageContainer.attr("href")?.replace("../", "") ?? ""}`;

  const title = $el.find("h3 a").attr("title") ?? "Unknown Title";

  const ratingClass = $el.find(".star-rating").attr("class") ?? "";
  const rating = parseRating(ratingClass);

  const priceRaw = $el.find(".price_color").text().trim();
  const { amount, currency } = parsePrice(priceRaw);

  const availability = $el.find(".availability").text().trim();

  return {
    title,
    price: amount,
    currency,
    rating,
    availability,
    thumbnail,
    url: bookUrl,
  };
}

export class CheerioHTMLParser implements IHTMLParser {
  private baseURL = "https://books.toscrape.com";
  private catalogueURL = "https://books.toscrape.com/catalogue";

  parseBooks(html: string): IBook[] {
    const $ = cheerio.load(html);
    const books: IBook[] = [];

    $("article.product_pod").each((_, el) => {
      books.push(parseBookElement(el, $, this.baseURL, this.catalogueURL));
    });

    return books;
  }

  hasNextPage(html: string): boolean {
    const $ = cheerio.load(html);
    return $("li.next a").length > 0;
  }

  getTotalPages(html: string): number {
    const $ = cheerio.load(html);
    const currentPageText = $("li.current").text().trim();
    const match = currentPageText.match(/Page \d+ of (\d+)/);
    return match ? parseInt(match[1], 10) : 0;
  }
}
