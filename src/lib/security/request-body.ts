export type BodyReadResult =
  | { ok: true; data: unknown }
  | { ok: false; reason: "TOO_LARGE" | "INVALID_JSON" };

/**
 * Streams a JSON request body with a strict byte ceiling, cancelling the stream
 * immediately if the payload exceeds `maxBytes` rather than buffering unbounded input.
 */
export async function readJsonBodyWithLimit(
  request: Request,
  maxBytes: number
): Promise<BodyReadResult> {
  if (!request.body) {
    // Fallback for test/synthetic Requests without a readable stream
    let text: string;
    try {
      text = await request.text();
    } catch {
      return { ok: false, reason: "INVALID_JSON" };
    }
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      return { ok: false, reason: "TOO_LARGE" };
    }
    try {
      return { ok: true, data: JSON.parse(text) };
    } catch {
      return { ok: false, reason: "INVALID_JSON" };
    }
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, reason: "TOO_LARGE" };
        }
        chunks.push(value);
      }
    }
  } catch {
    await reader.cancel().catch(() => {});
    return { ok: false, reason: "INVALID_JSON" };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const rawText = new TextDecoder("utf-8", { fatal: false }).decode(combined);
  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return { ok: false, reason: "INVALID_JSON" };
  }
}
