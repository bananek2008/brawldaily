import type { Metadata } from 'next'
import { MissionsBrowser } from '@/components/missions-browser'
import { Card, PageHeader } from '@/components/ui-bits'
import { CATEGORY_LABEL, DIFFICULTY, REWARD_MATRIX, type Category, type Difficulty } from '@/lib/missions'

export const metadata: Metadata = { title: 'Misje' }

export default function MissionsPage() {
  return (
    <>
      <PageHeader
        title="Misje"
        lead="Codzienne, tygodniowe i sezonowe wyzwania BrawlDaily. Po zalogowaniu postęp jest liczony na serwerze, a nagrody trafiają do portfela BrawlCoins. Część misji wymaga połączonego konta Brawl Stars."
      />
      <MissionsBrowser />
      <Card className="mt-10">
        <h2 className="font-heading text-xl font-semibold">Ekonomia BrawlCoins</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          BrawlCoins — punkty BrawlDaily, niezależne od waluty Brawl Stars. Poniższe widełki to konfigurowalna propozycja platformy, nie wartości z gry.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left text-sm">
            <caption className="sr-only">Widełki nagród BC według kategorii i trudności</caption>
            <thead>
              <tr className="text-muted-foreground">
                <th scope="col" className="py-2 pr-3">Kategoria</th>
                {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
                  <th key={d} scope="col" className="py-2 pr-3" style={{ color: DIFFICULTY[d].color }}>{DIFFICULTY[d].label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(Object.keys(REWARD_MATRIX) as Category[]).map((c) => (
                <tr key={c} className="border-t border-border">
                  <th scope="row" className="py-2 pr-3 font-semibold">{CATEGORY_LABEL[c]}</th>
                  {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
                    <td key={d} className="py-2 pr-3 tabular-nums">{REWARD_MATRIX[c][d].join('–')}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}
