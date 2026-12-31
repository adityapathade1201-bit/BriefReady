import type { z } from "zod";
import type {
  ClarificationVerifyRequestSchema,
  ClarificationVerifyResponseSchema,
  ClarificationVerifySuccessResponseSchema,
  RawClarificationVerificationSchema,
} from "@/schemas/clarification";

export type ClarificationVerifyRequest = z.infer<
  typeof ClarificationVerifyRequestSchema
>;
export type RawClarificationVerification = z.infer<
  typeof RawClarificationVerificationSchema
>;
export type ClarificationVerifySuccessResponse = z.infer<
  typeof ClarificationVerifySuccessResponseSchema
>;
export type ClarificationVerifyResponse = z.infer<
  typeof ClarificationVerifyResponseSchema
>;
