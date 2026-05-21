import { describe, it, expect, vi } from "vitest";
import { ScrapeCatalog } from "../src/application/use-cases/scrape-catalog/ScrapeCatalog";
import type { IHTTPClient } from "../src/application/adapters/IHTTPClient";
import type { IHTMLParser } from "../src/application/adapters/IHTMLParser";
import type { IBooksRepository } from "../src/application/repositories/IBooksRepository";
import type { IBook } from "../src/application/entities/IBook";

const mockBook = (title: string): IBook => ({
  title,
  price: 10.0,
  currency: "GBP",
  rating: 3,
  availability: "In stock",
  thumbnail: "http://example.com/thumb.jpg",
  url: "http://example.com/book",
});

describe("ScrapeCatalog (use-case)", () => {
  it("scrapes a single page catalog", async () => {
    const books = [mockBook("Book A"), mockBook("Book B")];

    const mockHTTP: IHTTPClient = {
      fetchHTML: vi.fn().mockResolvedValue("<html></html>"),
      fetchPage: vi.fn().mockResolvedValue("<html></html>"),
      delayBetweenRequests: vi.fn().mockResolvedValue(undefined),
      getBaseURL: vi.fn().mockReturnValue("http://base"),
      getCatalogueURL: vi.fn().mockReturnValue("http://catalogue"),
    };

    const mockParser: IHTMLParser = {
      parseBooks: vi.fn().mockReturnValue(books),
      hasNextPage: vi.fn().mockReturnValue(false),
      getTotalPages: vi.fn().mockReturnValue(1),
    };

    const mockRepo: IBooksRepository = {
      save: vi.fn().mockResolvedValue(undefined),
    };

    const useCase = new ScrapeCatalog(mockHTTP, mockParser, mockRepo);
    const { result } = await useCase.execute({});

    expect(result.totalPages).toBe(1);
    expect(result.totalBooks).toBe(2);
    expect(result.books).toHaveLength(2);
    expect(result.books[0].title).toBe("Book A");
    expect(mockHTTP.fetchPage).toHaveBeenCalledWith(1);
    expect(mockParser.parseBooks).toHaveBeenCalled();
    expect(mockRepo.save).toHaveBeenCalledWith(books, expect.any(Object));
  });

  it("scrapes multiple pages", async () => {
    const mockHTTP: IHTTPClient = {
      fetchHTML: vi.fn().mockResolvedValue("<html></html>"),
      fetchPage: vi.fn().mockResolvedValue("<html></html>"),
      delayBetweenRequests: vi.fn().mockResolvedValue(undefined),
      getBaseURL: vi.fn().mockReturnValue("http://base"),
      getCatalogueURL: vi.fn().mockReturnValue("http://catalogue"),
    };

    let callCount = 0;
    const mockParser: IHTMLParser = {
      parseBooks: vi.fn().mockReturnValue([mockBook(`Book ${callCount}`)]),
      hasNextPage: vi.fn().mockImplementation(() => {
        callCount++;
        return callCount < 3;
      }),
      getTotalPages: vi.fn().mockReturnValue(3),
    };

    const mockRepo: IBooksRepository = {
      save: vi.fn().mockResolvedValue(undefined),
    };

    const useCase = new ScrapeCatalog(mockHTTP, mockParser, mockRepo);
    const { result } = await useCase.execute({});

    expect(result.totalPages).toBe(3);
    expect(mockHTTP.fetchPage).toHaveBeenCalled();
    expect(mockHTTP.delayBetweenRequests).toHaveBeenCalledTimes(2);
  });
});
