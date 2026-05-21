export interface IHTTPClient {
  fetchHTML(url: string): Promise<string>;
  fetchPage(pageNumber: number): Promise<string>;
  delayBetweenRequests(): Promise<void>;
  getBaseURL(): string;
  getCatalogueURL(): string;
}

export const IHTTPClient = Symbol("IHTTPClient");
