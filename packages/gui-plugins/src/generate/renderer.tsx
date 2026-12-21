import { lazy, onCleanup, Suspense } from "solid-js"
import { Command, type Plugin } from "@coderrupee/plugin/gui"
import { onIdle } from "@coderrupee/plugin/gui/builtin"
import type { GenerateMode } from "./api"

const setup: Plugin.Setup = (ctx) => {
  const Dialog = lazy(() => import("./dialog"))
  onCleanup(onIdle(() => void Dialog.preload()))

  const open = (mode: GenerateMode, prompt?: string) => {
    ctx.dialogs.open((dialog) => (
      <Suspense>
        <Dialog dialog={dialog} initialMode={mode} initialPrompt={prompt} />
      </Suspense>
    ))
  }

  ctx.add(
    Command,
    (): Command => ({
      id: "open",
      title: ctx.t("command.open"),
      description: ctx.t("command.description"),
      group: ctx.t("command.category"),
      slash: { name: "generate", arguments: true },
      run: (input) => {
        const value = input?.trim() ?? ""

        open("image", value)
      },
    }),
  )

  ctx.add(
    Command,
    (): Command => ({
      id: "image",
      title: ctx.t("command.image"),
      description: ctx.t("command.imageDescription"),
      group: ctx.t("command.category"),
      slash: { name: "image", arguments: true },
      run: (input) => open("image", input?.trim()),
    }),
  )

  ctx.add(
    Command,
    (): Command => ({
      id: "video",
      title: ctx.t("command.video"),
      description: ctx.t("command.videoDescription"),
      group: ctx.t("command.category"),
      slash: { name: "video", arguments: true },
      run: (input) => open("video", input?.trim()),
    }),
  )

  ctx.add(
    Command,
    (): Command => ({
      id: "speech",
      title: ctx.t("command.speech"),
      description: ctx.t("command.speechDescription"),
      group: ctx.t("command.category"),
      slash: { name: "speech", arguments: true },
      run: (input) => open("speech", input?.trim()),
    }),
  )

  ctx.add(
    Command,
    (): Command => ({
      id: "transcribe",
      title: ctx.t("command.transcription"),
      description: ctx.t("command.transcriptionDescription"),
      group: ctx.t("command.category"),
      slash: { name: "transcribe" },
      run: () => open("transcription"),
    }),
  )
}

export default setup
