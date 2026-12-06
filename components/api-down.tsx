import { Card } from './ui-bits'

export function ApiDown({ what }: { what: string }) {
  return (
    <Card className="border-accent/40">
      <h2 className="font-heading text-lg font-semibold">Dane chwilowo niedostępne</h2>
      <p className="mt-1 text-sm text-muted-foreground">Nie udało się pobrać {what} Spróbuj ponownie za chwilę.</p>
    </Card>
  )
}
