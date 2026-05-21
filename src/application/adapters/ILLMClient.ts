export interface ILLMParsedInfo {
  genre: string;
  themes: string[];
  targetAudience: string;
  mood: string;
  complexity: string;
}

export interface ILLMClient {
  parseDescription(description: string): Promise<ILLMParsedInfo | null>;
}

export const ILLMClient = Symbol("ILLMClient");
