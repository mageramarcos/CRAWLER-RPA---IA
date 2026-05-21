import joi from "joi";

import validator from "@utils/validator";
import { BadRequestException } from "@utils/exceptions";
import { IUseCase } from "@utils/use_cases";
import type { IBrowserClient } from "@adapters/IBrowserClient";
import { logger } from "@utils/logger";

export type ScrapeBookDetailRequest = {
  urls: string[];
};

export type ScrapeBookDetailResponse = {
  books: Array<{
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
  }>;
};

export class ScrapeBookDetail
  implements IUseCase<ScrapeBookDetailRequest, ScrapeBookDetailResponse>
{
  constructor(private readonly browserClient: IBrowserClient) {}

  async execute({ urls }: ScrapeBookDetailRequest): Promise<ScrapeBookDetailResponse> {
    const results: ScrapeBookDetailResponse["books"] = [];

    for (let i = 0; i < urls.length; i++) {
      logger.info(`Playwright: page ${i + 1}/${urls.length} — ${urls[i]}`);

      const detail = await this.browserClient.scrapeDetailPage(urls[i]);
      if (detail) {
        results.push(detail);
      }

      if (i < urls.length - 1) {
        await new Promise((r) => setTimeout(r, 2000));
      }
    }

    await this.browserClient.close();

    return { books: results };
  }

  async validate(data: ScrapeBookDetailRequest): Promise<ScrapeBookDetailRequest> {
    const schema = joi.object<ScrapeBookDetailRequest>({
      urls: joi.array().items(joi.string().uri()).min(1).required(),
    });
    const validated = await validator(schema, data);
    if (!validated.isValid) {
      throw new BadRequestException({
        error_code: "INVALID_BOOK_DETAIL_REQUEST",
        error_description: validated.error,
      });
    }
    return validated.data;
  }
}
