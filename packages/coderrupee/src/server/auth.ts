export * as ServerAuth from "./auth"

import { ConfigService } from "@/effect/config-service"
import { Flag } from "@coderrupee/core/flag/flag"
import { verifySession } from "@coderrupee/server/auth"
import { Config as EffectConfig, Context, Option, Redacted } from "effect"

export type Credentials = {
  password?: string
  username?: string
}

export type DecodedCredentials = {
  readonly username: string
  readonly password: Redacted.Redacted
}

export class Config extends ConfigService.Service<Config>()("@coderrupee/ServerAuthConfig", {
  password: EffectConfig.String("CODERRUPEE_SERVER_PASSWORD").pipe(EffectConfig.option),
  username: EffectConfig.String("CODERRUPEE_SERVER_USERNAME").pipe(EffectConfig.withDefault("coderrupee")),
}) {}

export type Info = Context.Service.Shape<typeof Config>

export function required(config: Info) {
  return Option.isSome(config.password) && config.password.value !== ""
}

// Session tokens issued by pairing links are accepted anywhere the password is.
export function authorized(credentials: DecodedCredentials, config: Info) {
  if (Option.isNone(config.password) || credentials.username !== config.username) return false
  const password = Redacted.value(credentials.password)
  return password === config.password.value || verifySession(password, config)
}

export function header(credentials?: Credentials) {
  const password = credentials?.password ?? Flag.CODERRUPEE_SERVER_PASSWORD
  if (!password) return undefined

  const username = credentials?.username ?? Flag.CODERRUPEE_SERVER_USERNAME ?? "coderrupee"
  return `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`
}

export function headers(credentials?: Credentials) {
  const authorization = header(credentials)
  if (!authorization) return undefined
  return { Authorization: authorization }
}
