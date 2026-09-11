import type { FormEvent } from 'react'
import { KeyRound, Link2, LoaderCircle } from 'lucide-react'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'

export type ConnectionFormProps = {
  serverUrl: string
  apiToken: string
  busy: boolean
  onConnect: (serverUrl: string, apiToken: string) => Promise<void>
  onCredentialsChange: (serverUrl: string, apiToken: string) => void
}

export function ConnectionForm({
  serverUrl,
  apiToken,
  busy,
  onConnect,
  onCredentialsChange,
}: ConnectionFormProps) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await onConnect(serverUrl, apiToken)
  }

  return (
    <form className="connection-form grid gap-4" onSubmit={submit}>
      <div className="grid gap-2">
        <Label htmlFor="immich-server-url">Immich server URL</Label>
        <Input
          id="immich-server-url"
          type="text"
          placeholder="https://photos.example.com"
          value={serverUrl}
          onChange={(event) =>
            onCredentialsChange(event.target.value, apiToken)
          }
          autoComplete="url"
          required
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="immich-api-token">API token</Label>
        <div className="relative">
          <KeyRound
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="immich-api-token"
            className="pl-9"
            type="password"
            placeholder="Paste an Immich API token"
            value={apiToken}
            onChange={(event) =>
              onCredentialsChange(serverUrl, event.target.value)
            }
            autoComplete="current-password"
            required
          />
        </div>
      </div>
      <Button type="submit" disabled={busy} className="w-full sm:w-auto">
        {busy ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <Link2 aria-hidden="true" />
        )}
        {busy ? 'Connecting…' : 'Connect to Immich'}
      </Button>
    </form>
  )
}
