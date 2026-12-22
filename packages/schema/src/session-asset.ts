export * as SessionAsset from "./session-asset.js"

import { Schema } from "effect"
import { BlobStore } from "./blob-store.js"
import { optional } from "./schema.js"
import { SessionID } from "./session-id.js"
import { SessionMessage } from "./session-message.js"

export const Hash = Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/u)).annotate({
  identifier: "Session.Asset.Hash",
})

export const Type = Schema.Literals(["image", "video", "audio", "document"]).annotate({
  identifier: "SessionAsset.Type",
  description:
    "document is a PDF, office, iWork, OpenDocument, EPUB, RTF or ZIP file. Text files, as Markdown, plain text and code, are not assets.",
})
export type Type = typeof Type.Type

export const Source = Schema.Literals(["user", "tool", "generated", "reply", "written"]).annotate({
  identifier: "SessionAsset.Source",
  description:
    "Where it came from: a user attachment (inline, or sent as a path), a tool's output (a file it returned, or a document the read tool read), an image or video generation, a file a finished reply names, or a file the write tool wrote.",
})
export type Source = typeof Source.Type

export const Time = Schema.Struct({
  created: Schema.Finite.annotate({ description: "When the message that shows it was created." }),
  updated: Schema.Finite.annotate({ description: "When the index last changed this row." }),
}).annotate({ identifier: "SessionAsset.Time" })

export const Size = Schema.Struct({ width: Schema.Finite, height: Schema.Finite }).annotate({
  identifier: "Blob.Size",
  description: "Display size in pixels, rotation applied, read from the bytes when stored",
})

export const Order = Schema.Literals(["asc", "desc"]).annotate({ identifier: "SessionAsset.Order" })
export type Order = typeof Order.Type

export const ListCursor = Schema.String.annotate({
  identifier: "SessionAsset.ListCursor",
  description: "Opaque pagination cursor returned as cursor.next in the previous response.",
})

export const Counts = Schema.Struct({
  image: Schema.Number,
  video: Schema.Number,
  audio: Schema.Number,
  document: Schema.Number,
}).annotate({ identifier: "SessionAsset.Counts" })

export interface Info extends Schema.Schema.Type<typeof Info> {}
export const Info = Schema.Struct({
  id: Schema.String,
  sessionID: SessionID,
  messageID: SessionMessage.ID,
  callID: optional(Schema.String),
  source: Source,
  type: Type,
  mime: Schema.String,
  name: optional(Schema.String),
  key: Schema.String,
  blobID: optional(BlobStore.ID),
  path: optional(Schema.String),
  environmentID: optional(Schema.String),
  bytes: optional(Schema.Number),
  size: optional(Size),
  durationMs: optional(Schema.Number),
  text: optional(Schema.String),
  time: Time,
  // Compatibility fields kept for the existing gallery and CoderRupee clients.
  hash: optional(Hash),
  uri: optional(Schema.String),
}).annotate({ identifier: "Session.Asset.Info" })

export const ListResponse = Schema.Struct({
  data: Schema.Array(Info),
  cursor: Schema.Struct({ next: Schema.Union([ListCursor, Schema.Null]) }),
  counts: optional(Schema.Union([Counts, Schema.Null])),
}).annotate({ identifier: "SessionAsset.ListResponse" })
export interface ListResponse extends Schema.Schema.Type<typeof ListResponse> {}
