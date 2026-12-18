// Runs the solver off the main thread: hints, stuck checks and the daily puzzle.
import { dailyLevel } from '../logic/daily.ts'
import type { Level } from '../logic/rules.ts'
import { solve } from '../logic/solver.ts'
import type { WorkerRequest, WorkerResponse } from './protocol.ts'

const reply = (message: WorkerResponse) => self.postMessage(message)

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data
  if (request.type === 'solve') {
    const level: Level = request.level
    const result = solve(level, Int8Array.from(request.cells), request.cap)
    reply({ type: 'solve', id: request.id, status: result.status, path: result.status === 'solved' ? result.path : [] })
  } else {
    reply({ type: 'daily', id: request.id, level: dailyLevel(request.key) })
  }
}
