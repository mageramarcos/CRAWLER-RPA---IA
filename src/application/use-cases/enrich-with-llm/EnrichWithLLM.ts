import joi from "joi";

import validator from "@utils/validator";
import { BadRequestException } from "@utils/exceptions";
import { IUseCase } from "@utils/use_cases";
import type { ILLMClient, ILLMParsedInfo } from "@adapters/ILLMClient";
import { logger } from "@utils/logger";

export type EnrichWithLLMRequest = {
  books: Array<{ title: string; description: string }>;
};

export type EnrichWithLLMResponse = {
  enriched: Array<{
    title: string;
    description: string;
    llm?: ILLMParsedInfo;
  }>;
};

export class EnrichWithLLM
  implements IUseCase<EnrichWithLLMRequest, EnrichWithLLMResponse>
{
  constructor(private readonly llmClient: ILLMClient) {}

  async execute({
    books,
  }: EnrichWithLLMRequest): Promise<EnrichWithLLMResponse> {
    const maxBooks = parseInt(process.env.LLM_MAX_BOOKS ?? "0", 10);
    const booksToProcess = maxBooks > 0 ? books.slice(0, maxBooks) : books;

    logger.info(`LLM: enriching ${booksToProcess.length} of ${books.length} books`);

    const enriched: EnrichWithLLMResponse["enriched"] = [];

    for (const book of booksToProcess) {
      logger.info(`LLM: processing "${book.title.substring(0, 40)}..."`);
      const llm = await this.llmClient.parseDescription(book.description);
      enriched.push({ ...book, llm: llm ?? undefined });
      await new Promise((r) => setTimeout(r, 500));
    }

    return { enriched };
  }

  async validate(data: EnrichWithLLMRequest): Promise<EnrichWithLLMRequest> {
    const schema = joi.object<EnrichWithLLMRequest>({
      books: joi
        .array()
        .items(
          joi.object({
            title: joi.string().required(),
            description: joi.string().required(),
          })
        )
        .min(1)
        .required(),
    });
    const validated = await validator(schema, data);
    if (!validated.isValid) {
      throw new BadRequestException({
        error_code: "INVALID_LLM_REQUEST",
        error_description: validated.error,
      });
    }
    return validated.data;
  }
}
