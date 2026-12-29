/** Stands in for a player with a flaw: some lists make it die. Everything else it answers at once. */
import { createInterface } from 'node:readline'
const dies = (l: any, when: string) => l?.[0]?.[0] === when
for await (const line of createInterface({ input: process.stdin })) {
  const q = JSON.parse(line)
  if (
    (q.lists ?? []).some((l: any) => dies(l, 'dies at once')) ||
    (q.do === 'catch' && dies(q.list, 'dies later')) ||
    (q.do === 'level' && dies(q.list, 'dies on the release'))
  )
    process.exit(9)
  if ((q.lists ?? []).some((l: any) => dies(l, 'takes a while'))) await new Promise((r) => setTimeout(r, 700))
  if (q.do === 'level' && dies(q.list, 'slow on the release')) await new Promise((r) => setTimeout(r, 250))
  const a = {
    open: { places: 4 },
    entry: q.lists?.map((list: any) => ({ list, felt: [0, 1, 2, 3] })),
    felt: [],
    catch: { caught: !dies(q.list, 'catches nothing'), truth: { work: 1, held: [] } },
    level: q.list?.[0]?.[0] === 'worse' ? 'books off' : 'same',
    name: { where: 'here', bug: 'a bug' },
  }[q.do as string]
  process.stdout.write(JSON.stringify(a) + '\n')
}
