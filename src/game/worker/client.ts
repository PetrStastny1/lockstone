import type { Cells, Level } from '../logic/rules.ts'
import type { WorkerRequest, WorkerResponse } from './protocol.ts'

type Pending = (response: WorkerResponse) => void

/** Promise wrapper around the solver worker. A newer `solve` on the same channel makes older ones resolve as 'unknown'. */
export class SolverClient {
  private worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' })
  private next = 1
  private pending = new Map<number, Pending>()
  private latest = new Map<string, number>()

  constructor() {
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const done = this.pending.get(event.data.id)
      this.pending.delete(event.data.id)
      done?.(event.data)
    }
  }

  private send(request: WorkerRequest): Promise<WorkerResponse> {
    return new Promise((resolve) => {
      this.pending.set(request.id, resolve)
      this.worker.postMessage(request)
    })
  }

  async solve(channel: 'hint' | 'check', level: Level, cells: Cells, cap = 900_000): Promise<{ status: 'solved' | 'stuck' | 'unknown'; path: number[] }> {
    const id = this.next++
    this.latest.set(channel, id)
    const response = await this.send({ type: 'solve', id, level, cells: Array.from(cells), cap })
    if (response.type !== 'solve' || id !== this.latest.get(channel)) return { status: 'unknown', path: [] }
    return { status: response.status, path: response.path }
  }

  async daily(key: string): Promise<Level> {
    const response = await this.send({ type: 'daily', id: this.next++, key })
    if (response.type !== 'daily') throw new Error('Unexpected worker reply')
    return response.level
  }
}
