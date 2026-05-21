import { writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { IBook, IScrapeResult } from "@entities/IBook";
import type { IBooksRepository } from "@repositories/IBooksRepository";
import { logger } from "@utils/logger";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const outputDir = resolve(rootDir, "output");

function saveJSON(result: IScrapeResult): string {
  mkdirSync(outputDir, { recursive: true });
  const filepath = resolve(outputDir, "books.json");
  writeFileSync(filepath, JSON.stringify(result, null, 2), "utf-8");
  return filepath;
}

function saveCSV(books: IBook[]): string {
  mkdirSync(outputDir, { recursive: true });
  const filepath = resolve(outputDir, "books.csv");

  const headers = ["title", "price", "currency", "rating", "availability", "thumbnail", "url"];
  const escapeCSV = (value: string | number): string => {
    const str = String(value);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = books.map((book) =>
    headers.map((h) => escapeCSV(book[h as keyof IBook])).join(",")
  );

  const csv = [headers.join(","), ...rows].join("\n");
  writeFileSync(filepath, csv, "utf-8");
  return filepath;
}

export class FileBooksRepository implements IBooksRepository {
  async save(books: IBook[], result: IScrapeResult): Promise<void> {
    const jsonPath = saveJSON(result);
    logger.info(`Saved ${result.totalBooks} books to JSON`, { filepath: jsonPath });

    const csvPath = saveCSV(books);
    logger.info(`Saved ${books.length} books to CSV`, { filepath: csvPath });
  }
}
