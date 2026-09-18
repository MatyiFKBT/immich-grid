import { RefreshCw } from 'lucide-react'
import { ErrorBoundary } from 'react-error-boundary'
import type { FallbackProps } from 'react-error-boundary'
import type { ReactNode } from 'react'

import { Button } from './ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from './ui/card'

type CanvasErrorBoundaryProps = {
  children: ReactNode
}

export function CanvasErrorBoundary({ children }: CanvasErrorBoundaryProps) {
  return (
    <ErrorBoundary FallbackComponent={CanvasErrorFallback}>
      {children}
    </ErrorBoundary>
  )
}

function CanvasErrorFallback({ resetErrorBoundary }: FallbackProps) {
  return (
    <Card className="island-shell" role="alert">
      <CardHeader>
        <CardTitle>Canvas unavailable</CardTitle>
        <CardDescription>
          The image board could not be rendered. Try loading it again.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button type="button" variant="outline" onClick={resetErrorBoundary}>
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
      </CardContent>
    </Card>
  )
}
