import type { IBook } from "@entities/IBook";

export interface IHTMLParser {
  parseBooks(html: string): IBook[];
  hasNextPage(html: string): boolean;
  getTotalPages(html: string): number;
}

export const IHTMLParser = Symbol("IHTMLParser");
