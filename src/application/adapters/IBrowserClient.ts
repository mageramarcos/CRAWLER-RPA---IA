export interface IBookDetail {
  title: string;
  price: number;
  currency: string;
  rating: number;
  availability: string;
  availabilityQuantity: number;
  description: string;
  thumbnail: string;
  url: string;
  upc: string;
  productType: string;
  reviews: number;
  screenshot: string;
}

export interface IBrowserClient {
  scrapeDetailPage(url: string): Promise<IBookDetail | null>;
  close(): Promise<void>;
}

export const IBrowserClient = Symbol("IBrowserClient");
