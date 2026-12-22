import { Generate } from "@coderrupee/schema/generate"
import { Model } from "@coderrupee/schema/model"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api"
import { InvalidRequestError, ResourceNotFoundError, ServiceUnavailableError } from "../errors"

const TextInput = Schema.Struct({
  prompt: Schema.String,
  model: Schema.NullOr(Model.Ref).pipe(Schema.optional),
})
const TextResponse = Schema.Struct({ data: Schema.Struct({ text: Schema.String }) })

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
    HttpApiEndpoint.post("experimental.generate.textLegacy", "/api/experimental/generate", {
      payload: TextInput,
      success: TextResponse,
      error: [InvalidRequestError, ServiceUnavailableError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.generate.textLegacy",
        summary: "Generate text",
        description: "Generate text using the configured generation provider.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("experimental.generate.text", "/api/experimental/generate/text", {
      payload: TextInput,
      success: TextResponse,
      error: [InvalidRequestError, ServiceUnavailableError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.generate.text",
        summary: "Generate text",
        description: "Generate text using the configured generation provider.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("experimental.generate.decisions", "/api/experimental/generate/decisions", {
      payload: Generate.DecisionRequest,
      success: Schema.Struct({ data: Generate.DecisionResult }),
      error: [InvalidRequestError, ServiceUnavailableError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.generate.decisions",
        summary: "Generate structured decisions",
        description: "Ask structured decision questions over supplied input using a configured model.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("experimental.generate.video.create", "/api/experimental/generate/video", {
      payload: Generate.VideoRequest,
      success: Schema.Struct({ data: Generate.VideoRunning }),
      error: [InvalidRequestError, ServiceUnavailableError],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.generate.video.create",
        summary: "Create a video generation",
        description:
          "Submit a video job to a video model using the server's base configuration and return its ID once the provider accepted it. The server polls the job and stores the finished videos as blobs; read the job with GET /api/experimental/generate/video/:id and the video with GET /api/experimental/blob/:blobID/content.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("experimental.generate.video.get", "/api/experimental/generate/video/:id", {
      params: { id: Generate.VideoID },
      success: Schema.Struct({ data: Generate.VideoJob }),
      error: ResourceNotFoundError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "experimental.generate.video.get",
        summary: "Read a video generation",
        description:
          "Read a video job: running, completed with its videos' blobs, or error with a reason. Jobs survive a server restart, which resumes polling running ones. A job is not found 24 hours after it finished, or once none of its blobs remain.",
      }),
    ),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "generate",
      description: "Transcription, speech, image and video generation routes.",
    }),
  )
