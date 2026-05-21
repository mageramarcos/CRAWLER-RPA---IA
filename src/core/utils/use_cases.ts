import { ProcessOptions, Response, SuccessResponse } from "@utils/response";
import { isHttpException, ServerErrorException } from "@utils/exceptions";
import { functionLogger } from "@utils/logger";

export interface IUseCase<T, K> {
  validate?(data: T): Promise<T>;
  execute(data: T): Promise<K>;
}

export interface IWrappedUseCase<T, K> {
  handle(data: T): Promise<Response<K>>;
}

export class UseCaseHandler<T, K> implements IWrappedUseCase<T, K> {
  constructor(private useCase: IUseCase<T, K>) {}

  async handle(data: T): Promise<Response<K>> {
    try {
      const validated =
        this.useCase.validate !== undefined
          ? await this.useCase.validate(data)
          : data;
      const result = await this.useCase.execute(validated);

      return new SuccessResponse({ ...result });
    } catch (error) {
      if (isHttpException(error)) {
        return error;
      }
      functionLogger({
        data: [error instanceof Error ? error.message : String(error)],
        function_name: this.useCase.execute.name,
        process: ProcessOptions.FAILED,
        class_name: this.useCase.constructor.name,
      });
      return new ServerErrorException("Unexpected error");
    }
  }
}
