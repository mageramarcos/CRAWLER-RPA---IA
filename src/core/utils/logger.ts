import { ProcessOptions } from "@utils/response";

const levels = { debug: 0, info: 1, warn: 2, error: 3 } as const;
type Level = keyof typeof levels;

const currentLevel: Level = "info";

function log(level: Level, message: string, data?: unknown) {
  if (levels[level] < levels[currentLevel]) return;
  const timestamp = new Date().toISOString();
  const prefix = `[${timestamp}] [${level.toUpperCase()}]`;
  if (data !== undefined) {
    console.log(prefix, message, JSON.stringify(data, null, 2));
  } else {
    console.log(prefix, message);
  }
}

export const logger = {
  debug: (msg: string, data?: unknown) => log("debug", msg, data),
  info: (msg: string, data?: unknown) => log("info", msg, data),
  warn: (msg: string, data?: unknown) => log("warn", msg, data),
  error: (msg: string, data?: unknown) => log("error", msg, data),
};

interface FunctionLoggerParams {
  data: unknown[];
  function_name: string;
  process: ProcessOptions;
  class_name: string;
}

export function functionLogger({ data, function_name, process, class_name }: FunctionLoggerParams) {
  const level = process === ProcessOptions.FAILED ? "error" : "info";
  logger[level](`${class_name}.${function_name} [${process}]`, { data });
}
