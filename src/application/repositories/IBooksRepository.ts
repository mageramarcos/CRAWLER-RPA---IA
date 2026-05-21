import type { IBook, IScrapeResult } from "@entities/IBook";

export interface IBooksRepository {
  save(books: IBook[], result: IScrapeResult): Promise<void>;
  close?(): Promise<void>;
}
