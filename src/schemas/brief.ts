import { z } from "zod";

export const REQUIREMENT_STATUSES = ["Confirmed", "Unclear", "Missing"] as const;
export const RequirementStatusSchema = z.enum(REQUIREMENT_STATUSES);

export const REQUIREMENT_CATEGORIES = [
  "Deliverable",
  "Feature",
  "Constraint",
  "Exclusion",
  "Deadline",
  "Budget",
  "Responsibility",
  "Design",
  "Acceptance criteria",
  "Other",
] as const;
export const RequirementCategorySchema = z.enum(REQUIREMENT_CATEGORIES);

export const EVIDENCE_VERIFICATION_RESULTS = [
  "Supported",
  "Ambiguous",
  "Unsupported",
  "Not applicable",
] as const;
export const EvidenceVerificationResultSchema = z.enum(
  EVIDENCE_VERIFICATION_RESULTS
);

export const QUESTION_PRIORITIES = [
  "Blocking",
  "Important",
  "Refinement",
] as const;
export const QuestionPrioritySchema = z.enum(QUESTION_PRIORITIES);

export const REQUIREMENT_ORIGINS = [
  "ai-verified",
  "human-edited",
  "human-added",
] as const;
export const RequirementOriginSchema = z.enum(REQUIREMENT_ORIGINS);

export const OriginalProjectRequestSchema = z
  .object({
    id: z.string().trim().min(1),
    sourceId: z.string().trim().min(1),
    rawText: z.string().min(1, "Project request text cannot be empty."),
    submittedAt: z.string().datetime(),
    characterCount: z.number().int().nonnegative(),
  })
  .superRefine((req, ctx) => {
    if (req.characterCount !== req.rawText.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["characterCount"],
        message: "characterCount must exactly match rawText.length.",
      });
    }
  });

export const EVIDENCE_SOURCE_TYPES = [
  "original_request",
  "clarification_answer",
] as const;
export const EvidenceSourceTypeSchema = z.enum(EVIDENCE_SOURCE_TYPES);

export const ClarificationSourceDocumentSchema = z
  .object({
    sourceId: z.string().trim().min(1),
    questionId: z.string().trim().min(1),
    requirementId: z.string().trim().min(1),
    rawText: z.string().min(1, "Clarification answer text cannot be empty."),
    submittedAt: z.string().datetime(),
    characterCount: z.number().int().nonnegative(),
  })
  .superRefine((doc, ctx) => {
    if (doc.characterCount !== doc.rawText.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["characterCount"],
        message: "characterCount must exactly match rawText.length.",
      });
    }
  });

export const SourceEvidenceSchema = z
  .object({
    quotation: z.string().min(1, "Source evidence quotation cannot be empty."),
    sourceId: z.string().trim().min(1),
    startOffset: z.number().int().nonnegative(),
    endOffset: z.number().int().positive(),
    sourceType: EvidenceSourceTypeSchema.optional(),
    linkedQuestionId: z.string().trim().min(1).optional(),
  })
  .superRefine((ev, ctx) => {
    if (ev.endOffset <= ev.startOffset) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endOffset"],
        message: "endOffset must be strictly greater than startOffset.",
      });
    }
    if (ev.endOffset - ev.startOffset !== ev.quotation.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["quotation"],
        message: "Quotation length must match endOffset - startOffset.",
      });
    }
  });

export const ExtractedRequirementSchema = z
  .object({
    id: z.string().trim().min(1),
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    status: RequirementStatusSchema,
    category: RequirementCategorySchema,
    evidence: z.array(SourceEvidenceSchema),
    verificationResult: EvidenceVerificationResultSchema,
    origin: RequirementOriginSchema,
    humanEdited: z.boolean(),
    editedAt: z.string().datetime().optional(),
  })
  .superRefine((req, ctx) => {
    if (req.status === "Confirmed") {
      if (req.evidence.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["evidence"],
          message: "Confirmed requirements must have valid source evidence.",
        });
      }
      if (req.verificationResult !== "Supported") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["verificationResult"],
          message:
            "Unresolved or non-supported requirements cannot be marked Confirmed.",
        });
      }
    }

    if (req.status === "Unclear") {
      if (req.evidence.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["evidence"],
          message:
            "Unclear requirements must reference relevant original wording.",
        });
      }
      if (req.verificationResult === "Not applicable") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["verificationResult"],
          message:
            "Unclear requirements must have an evidence verification result of Supported, Ambiguous, or Unsupported.",
        });
      }
    }

    if (req.status === "Missing") {
      if (req.evidence.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["evidence"],
          message:
            "Missing requirements must not contain fabricated quotations.",
        });
      }
      if (req.verificationResult !== "Not applicable") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["verificationResult"],
          message:
            "Missing requirements must have verificationResult set to 'Not applicable'.",
        });
      }
    }

    if (req.origin === "ai-verified" && req.humanEdited) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["humanEdited"],
        message:
          "Requirements with origin 'ai-verified' cannot have humanEdited=true.",
      });
    }

    if (
      (req.origin === "human-edited" || req.origin === "human-added") &&
      !req.humanEdited
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["humanEdited"],
        message:
          "Human-edited or human-added requirements must set humanEdited=true.",
      });
    }
  });

export const ClarificationQuestionSchema = z.object({
  id: z.string().trim().min(1),
  priority: QuestionPrioritySchema,
  question: z.string().trim().min(1),
  rationale: z.string().trim().min(1),
  relatedRequirementIds: z.array(z.string().trim().min(1)),
});

export const ConfirmedDeliverableItemSchema = z
  .object({
    id: z.string().trim().min(1),
    requirementId: z.string().trim().min(1),
    title: z.string().trim().min(1),
    category: RequirementCategorySchema,
    completed: z.boolean().default(false),
  })
  .superRefine((item, ctx) => {
    if (item.category === "Exclusion") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["category"],
        message: "Exclusions must not appear as positive deliverables.",
      });
    }
  });

export const StructuredProjectBriefSchema = z
  .object({
    title: z.string().trim().min(1),
    summary: z.string().trim().min(1),
    originalRequest: OriginalProjectRequestSchema,
    requirements: z.array(ExtractedRequirementSchema),
    confirmedDeliverables: z.array(ConfirmedDeliverableItemSchema),
    exclusions: z.array(ExtractedRequirementSchema),
    clarificationQuestions: z.array(ClarificationQuestionSchema),
    clarificationSources: z.array(ClarificationSourceDocumentSchema).optional(),
    metadata: z.object({
      generatedAt: z.string().datetime(),
      model: z.string().trim().min(1).optional(),
      hasHumanEdits: z.boolean(),
      lastHumanEditAt: z.string().datetime().optional(),
    }),
  })
  .superRefine((brief, ctx) => {
    const reqById = new Map(brief.requirements.map((r) => [r.id, r]));

    brief.exclusions.forEach((excl, idx) => {
      if (excl.category !== "Exclusion") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["exclusions", idx, "category"],
          message: "Items in exclusions must have category 'Exclusion'.",
        });
      }
    });

    brief.confirmedDeliverables.forEach((deliv, idx) => {
      const linked = reqById.get(deliv.requirementId);
      if (!linked) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["confirmedDeliverables", idx, "requirementId"],
          message:
            "Confirmed deliverable must reference an existing requirement.",
        });
        return;
      }
      if (linked.category === "Exclusion") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["confirmedDeliverables", idx],
          message: "Exclusions must not appear as positive deliverables.",
        });
      }
      if (linked.status !== "Confirmed") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["confirmedDeliverables", idx],
          message:
            "Only Confirmed requirements can appear in confirmedDeliverables.",
        });
      }
    });

    const sourceTextMap = new Map<string, string>([
      [brief.originalRequest.sourceId, brief.originalRequest.rawText],
    ]);
    for (const doc of brief.clarificationSources ?? []) {
      sourceTextMap.set(doc.sourceId, doc.rawText);
    }

    const allRequirements = [...brief.requirements, ...brief.exclusions];
    allRequirements.forEach((req, idx) => {
      req.evidence.forEach((ev, evIdx) => {
        const sourceText = sourceTextMap.get(ev.sourceId);
        if (sourceText === undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["requirements", idx, "evidence", evIdx, "sourceId"],
            message:
              "Evidence sourceId must match originalRequest.sourceId or a registered clarification source.",
          });
          return;
        }
        const sliced = sourceText.slice(ev.startOffset, ev.endOffset);
        if (sliced !== ev.quotation) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["requirements", idx, "evidence", evIdx, "quotation"],
            message:
              "Evidence quotation must exactly match the slice of its source document.",
          });
        }
      });
    });

    const anyHumanEdited = allRequirements.some((r) => r.humanEdited);
    if (anyHumanEdited && !brief.metadata.hasHumanEdits) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["metadata", "hasHumanEdits"],
        message:
          "metadata.hasHumanEdits must be true when any requirement has humanEdited=true.",
      });
    }
  });

export const ApiErrorCodeSchema = z.enum([
  "INVALID_INPUT",
  "AI_NOT_CONFIGURED",
  "AI_TIMEOUT",
  "AI_PROVIDER_ERROR",
  "VERIFICATION_FAILED",
  "NOT_IMPLEMENTED",
  "INTERNAL_ERROR",
]);

export const AnalysisSuccessResponseSchema = z
  .object({
    ok: z.literal(true),
    requestId: z.string().trim().min(1),
    originalRequest: OriginalProjectRequestSchema,
    brief: StructuredProjectBriefSchema,
  })
  .superRefine((res, ctx) => {
    if (
      res.brief.originalRequest.id !== res.originalRequest.id ||
      res.brief.originalRequest.rawText !== res.originalRequest.rawText
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["brief", "originalRequest"],
        message: "The user's original request must remain unchanged.",
      });
    }
  });

export const AnalysisErrorResponseSchema = z.object({
  ok: z.literal(false),
  requestId: z.string().trim().min(1),
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().trim().min(1),
    retryable: z.boolean(),
  }),
});

export const AnalysisResponseSchema = z.discriminatedUnion("ok", [
  AnalysisSuccessResponseSchema,
  AnalysisErrorResponseSchema,
]);
