import assert from 'node:assert/strict'
import { test } from 'node:test'
import cs from './cs.json' with { type: 'json' }
import en from './en.json' with { type: 'json' }

test('Czech has exactly the English keys and the same placeholders', () => {
  assert.deepEqual(Object.keys(cs).sort(), Object.keys(en).sort())
  for (const key of Object.keys(en) as (keyof typeof en)[]) {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()
    assert.deepEqual(vars(cs[key]), vars(en[key]), key)
  }
})
