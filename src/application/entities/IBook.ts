export interface IBook {
  title: string;
  price: number;
  currency: string;
  rating: number;
  availability: string;
  thumbnail: string;
  url: string;
}

export interface IScrapeResult {
  books: IBook[];
  totalPages: number;
  totalBooks: number;
  scrapedAt: string;
}
