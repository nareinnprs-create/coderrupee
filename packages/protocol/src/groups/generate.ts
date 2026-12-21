import { Generate } from "@coderrupee/schema/generate"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api"
import { InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError } from "../errors"

const TranscriptionInput = Schema.Struct({
  audio: Generate.File,
  model: Schema.optional(Schema.String),
  language: Schema.optional(Schema.String),
  prompt: Schema.optional(Schema.String),
})
const TranscriptionResult = Schema.Struct({
  text: Schema.String,
  language: Schema.optional(Schema.String),
})

const SpeechInput = Schema.Struct({
  text: Schema.String,
  model: Schema.optional(Schema.String),
  voice: Schema.optional(Schema.String),
  format: Schema.optional(Schema.String),
  speed: Schema.optional(Schema.Number),
})
const SpeechResult = Schema.Struct({
  audio: Generate.File,
})

export const GenerateGroup = HttpApiGroup.make("server.generate")
  .add(
    HttpApiEndpoint.post("experimental.generate.transcription", "/api/experimental/generate/transcription", {
      payload: TranscriptionInput,
      success: TranscriptionResult,
      error: [InvalidRequestError, ServiceUnavailableError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.generate.transcription",
        summary: "Transcribe audio",
        description: "Transcribe audio using a configured transcription provider or OpenAI-compatible endpoint.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("experimental.generate.speech", "/api/experimental/generate/speech", {
      payload: SpeechInput,
      success: SpeechResult,
      error: [InvalidRequestError, ServiceUnavailableError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.generate.speech",
        summary: "Generate speech",
        description: "Synthesize speech using a configured TTS provider or OpenAI-compatible endpoint.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("experimental.generate.image", "/api/experimental/generate/image", {
      payload: Generate.ImageRequest,
      success: Generate.ImageResult,
      error: [InvalidRequestError, ServiceUnavailableError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.generate.image",
        summary: "Generate image",
        description: "Generate an image using a configured image provider or OpenAI-compatible endpoint.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("experimental.generate.video.create", "/api/experimental/generate/video", {
      payload: Generate.VideoRequest,
      success: Generate.VideoJob,
      error: [InvalidRequestError, ServiceUnavailableError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.generate.video.create",
        summary: "Create video generation job",
        description: "Start a video generation job and return its current status.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("experimental.generate.video.get", "/api/experimental/generate/video/:videoID", {
      params: { videoID: Generate.VideoID },
      success: Generate.VideoJob,
      error: ResourceNotFoundError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.generate.video.get",
        summary: "Get video generation job",
        description: "Read the status of a generated video job and its blob references when complete.",
      }),
    ),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "generate",
      description: "Transcription, speech, image and video generation routes.",
    }),
  )
