import { IFailedResponse, ProcessOptions } from "@utils/response";

export abstract class HttpException {
  process: ProcessOptions.FAILED = ProcessOptions.FAILED;
  status_code: number;
  body: string;

  constructor(response: Pick<IFailedResponse, "status_code" | "body">) {
    this.status_code = response.status_code;
    this.body =
      typeof response.body === "string"
        ? response.body
        : JSON.stringify(response.body);
  }
}

export class BadRequestException extends HttpException {
  constructor(message: { error_code: string; error_description: string }) {
    super({
      body: JSON.stringify(message),
      status_code: 400,
    });
  }
}

export class NotFoundException extends HttpException {
  constructor(message: { error_code: string; error_description: string }) {
    super({
      body: JSON.stringify(message),
      status_code: 404,
    });
  }
}

export class ServerErrorException extends HttpException {
  constructor(message: string) {
    super({ body: message, status_code: 500 });
  }
}

export const isHttpException = (arg: object): arg is HttpException => {
  return arg && "process" in arg && "body" in arg && "status_code" in arg;
};
