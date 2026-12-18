import type { Level } from '../logic/rules.ts'

export type WorkerRequest =
  | { type: 'solve'; id: number; level: Level; cells: number[]; cap: number }
  | { type: 'daily'; id: number; key: string }

export type WorkerResponse =
  | { type: 'solve'; id: number; status: 'solved' | 'stuck' | 'unknown'; path: number[] }
  | { type: 'daily'; id: number; level: Level }
