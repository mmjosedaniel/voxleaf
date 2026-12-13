import type {
  ByteCount,
  GenerationId,
  SegmentId,
  SpineItemId,
  createBookId,
  createMilliseconds,
  decodeAudioFrameV1,
  decodeNarrationSegmentV1,
  decodeReadingSessionV1,
} from "@voxleaf/shared";

declare const frame: ReturnType<typeof decodeAudioFrameV1>;
declare const segment: ReturnType<typeof decodeNarrationSegmentV1>;
declare const session: ReturnType<typeof decodeReadingSessionV1>;
declare const bookId: ReturnType<typeof createBookId>;
declare const milliseconds: ReturnType<typeof createMilliseconds>;

declare function acceptSegmentId(value: SegmentId): void;
declare function acceptGenerationId(value: GenerationId): void;
declare function acceptSpineItemId(value: SpineItemId): void;
declare function acceptBytes(value: ByteCount): void;

acceptSegmentId(frame.segmentId);
acceptSegmentId(segment.segmentId);
acceptGenerationId(session.generationId);
// @ts-expect-error A frame cannot identify its segment.
acceptSegmentId(frame.frameId);
// @ts-expect-error A session cannot identify a segment.
acceptSegmentId(segment.sessionId);
// @ts-expect-error A session cannot identify a generation.
acceptGenerationId(session.sessionId);
// @ts-expect-error A book cannot identify a spine item.
acceptSpineItemId(bookId);
// @ts-expect-error A duration cannot represent a byte count.
acceptBytes(milliseconds);
