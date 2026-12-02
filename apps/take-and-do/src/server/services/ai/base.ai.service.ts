import { z } from "zod";

import { primitiveHelper } from "@repo/shared";
import { getAIProvider } from "./provider";
import { BadRequestError } from "@/lib/api";

export class BaseAIService {
  protected readonly aiProvider = getAIProvider();

  constructor() {}

  async processPrompt<OutputSchema extends z.ZodTypeAny>(
    prompt: string,
    outputSchema: OutputSchema,
  ): Promise<AIResult<OutputSchema>> {
    const result = await this.parsePrompt(prompt, outputSchema);
    this.validateResult(result);
    return result;
  }

  protected validateInput<InputSchema extends z.ZodTypeAny>(
    input: unknown,
    inputSchema: InputSchema,
  ): z.output<InputSchema> {
    try {
      return inputSchema.parse(input);
    } catch (error) {
      throw new BadRequestError(`Failed on AI input validation: ${error}`);
    }
  }

  private async parsePrompt<OutputSchema extends z.ZodTypeAny>(
    prompt: string,
    outputSchema: OutputSchema,
  ): Promise<ParsePromptResult<OutputSchema>> {
    try {
      const response = await this.aiProvider.complete(prompt);
      const parsedResponse = this.parseJSON(response);
      const cleanedResponse = primitiveHelper.removeNullValues(
        parsedResponse as Record<string, unknown>,
      );
      return outputSchema.safeParse(cleanedResponse);
    } catch (error) {
      throw new Error(`Failed to parse AI response: ${error}`);
    }
  }

  private validateResult<T>(
    result: z.ZodSafeParseResult<T>,
  ): asserts result is z.ZodSafeParseSuccess<T> {
    if (result.success) return;

    const errors = result.error.issues
      .map((error: AIError) => `${error.path.map(String).join(".")}: ${error.message}`)
      .join(", ");
    throw new BadRequestError(`AI response failed validation: ${errors}`);
  }

  private parseJSON(content: string): unknown {
    // Handle potential markdown code blocks from AI
    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
    const cleanContent = jsonMatch ? jsonMatch[1].trim() : content.trim();

    try {
      return JSON.parse(cleanContent);
    } catch {
      throw new Error(
        `Failed to parse AI response as JSON: ${cleanContent.slice(0, 200)}`,
      );
    }
  }
}

type AIError = { path: PropertyKey[]; message: string };
type AIResult<OutputSchema extends z.ZodTypeAny> = z.ZodSafeParseSuccess<
  z.output<OutputSchema>
>;
type ParsePromptResult<OutputSchema extends z.ZodTypeAny> =
  z.ZodSafeParseResult<z.output<OutputSchema>>;
