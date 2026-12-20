import { AwsClient } from "aws4fetch"
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"

export namespace Storage {
  export interface Adapter {
    read(path: string): Promise<string | undefined>
    write(path: string, value: string): Promise<void>
    remove(path: string): Promise<void>
    list(options?: { prefix?: string; limit?: number; after?: string; before?: string }): Promise<string[]>
  }

  function createAdapter(client: AwsClient, endpoint: string, bucket: string): Adapter {
    const base = `${endpoint}/${bucket}`
    return {
      async read(path: string): Promise<string | undefined> {
        const response = await client.fetch(`${base}/${path}`)
        if (response.status === 404) return undefined
        if (!response.ok) throw new Error(`Failed to read ${path}: ${response.status}`)
        return response.text()
      },

      async write(path: string, value: string): Promise<void> {
        const response = await client.fetch(`${base}/${path}`, {
          method: "PUT",
          body: value,
          headers: {
            "Content-Type": "application/json",
          },
        })
        if (!response.ok) throw new Error(`Failed to write ${path}: ${response.status}`)
      },

      async remove(path: string): Promise<void> {
        const response = await client.fetch(`${base}/${path}`, {
          method: "DELETE",
        })
        if (!response.ok) throw new Error(`Failed to remove ${path}: ${response.status}`)
      },

      async list(options?: { prefix?: string; limit?: number; after?: string; before?: string }): Promise<string[]> {
        const prefix = options?.prefix || ""
        const params = new URLSearchParams({ "list-type": "2", prefix })
        if (options?.limit) params.set("max-keys", options.limit.toString())
        if (options?.after) {
          const afterPath = prefix + options.after + ".json"
          params.set("start-after", afterPath)
        }
        const response = await client.fetch(`${base}?${params}`)
        if (!response.ok) throw new Error(`Failed to list ${prefix}: ${response.status}`)
        const xml = await response.text()
        const keys: string[] = []
        const regex = /<Key>([^<]+)<\/Key>/g
        let match
        while ((match = regex.exec(xml)) !== null) {
          keys.push(match[1])
        }
        if (options?.before) {
          const beforePath = prefix + options.before + ".json"
          return keys.filter((key) => key < beforePath)
        }
        return keys
      },
    }
  }

  function s3(): Adapter {
    const bucket = process.env.CODERRUPEE_STORAGE_BUCKET!
    const region = process.env.CODERRUPEE_STORAGE_REGION || "us-east-1"
    const client = new AwsClient({
      region,
      accessKeyId: process.env.CODERRUPEE_STORAGE_ACCESS_KEY_ID!,
      secretAccessKey: process.env.CODERRUPEE_STORAGE_SECRET_ACCESS_KEY!,
    })
    return createAdapter(client, `https://s3.${region}.amazonaws.com`, bucket)
  }

  function r2() {
    const accountId = process.env.CODERRUPEE_STORAGE_ACCOUNT_ID!
    const client = new AwsClient({
      accessKeyId: process.env.CODERRUPEE_STORAGE_ACCESS_KEY_ID!,
      secretAccessKey: process.env.CODERRUPEE_STORAGE_SECRET_ACCESS_KEY!,
    })
    return createAdapter(client, `https://${accountId}.r2.cloudflarestorage.com`, process.env.CODERRUPEE_STORAGE_BUCKET!)
  }

  function local(): Adapter {
    const root = () => path.resolve(process.env.CODERRUPEE_STORAGE_DIR ?? path.join(process.cwd(), ".coderrupee-storage"))
    const resolve = (key: string) => {
      const base = root()
      const full = path.resolve(base, key)
      if (full !== base && !full.startsWith(base + path.sep)) throw new Error(`Invalid storage path: ${key}`)
      return full
    }
    const walk = async (dir: string, prefix: string): Promise<string[]> => {
      const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
      const keys: string[] = []
      for (const entry of entries) {
        const key = prefix ? `${prefix}/${entry.name}` : entry.name
        if (entry.isDirectory()) keys.push(...(await walk(path.join(dir, entry.name), key)))
        else if (entry.isFile() && key.endsWith(".json")) keys.push(key)
      }
      return keys
    }
    return {
      async read(key) {
        return readFile(resolve(key), "utf8").catch((error: NodeJS.ErrnoException) => {
          if (error.code === "ENOENT") return undefined
          throw error
        })
      },
      async write(key, value) {
        const full = resolve(key)
        await mkdir(path.dirname(full), { recursive: true })
        await writeFile(full, value, "utf8")
      },
      async remove(key) {
        await rm(resolve(key), { force: true })
      },
      async list(options) {
        const prefix = options?.prefix ?? ""
        let keys = (await walk(root(), "")).filter((key) => key.startsWith(prefix)).sort()
        if (options?.after) keys = keys.filter((key) => key > prefix + options.after + ".json")
        if (options?.before) keys = keys.filter((key) => key < prefix + options.before + ".json")
        if (options?.limit) keys = keys.slice(0, options.limit)
        return keys
      },
    }
  }

  function adapter(): Adapter {
    const type = process.env.CODERRUPEE_STORAGE_ADAPTER
    if (type === "local") return local()
    if (type === "r2") return r2()
    if (type === "s3") return s3()
    throw new Error(
      "No storage adapter configured; set CODERRUPEE_STORAGE_ADAPTER to local (with CODERRUPEE_STORAGE_DIR), s3 or r2",
    )
  }

  function resolve(key: string[]) {
    return key.join("/") + ".json"
  }

  export async function read<T>(key: string[]) {
    const result = await adapter().read(resolve(key))
    if (!result) return undefined
    return JSON.parse(result) as T
  }

  export function write<T>(key: string[], value: T) {
    return adapter().write(resolve(key), JSON.stringify(value))
  }

  export function remove(key: string[]) {
    return adapter().remove(resolve(key))
  }

  export async function list(options?: { prefix?: string[]; limit?: number; after?: string; before?: string }) {
    const p = options?.prefix ? options.prefix.join("/") + (options.prefix.length ? "/" : "") : ""
    const result = await adapter().list({
      prefix: p,
      limit: options?.limit,
      after: options?.after,
      before: options?.before,
    })
    return result.map((x) => x.replace(/\.json$/, "").split("/"))
  }

  export async function update<T>(key: string[], fn: (draft: T) => void) {
    const val = await read<T>(key)
    if (!val) throw new Error("Not found")
    fn(val)
    await write(key, val)
    return val
  }
}
