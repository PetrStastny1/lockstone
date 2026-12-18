import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Sound } from './audio.ts'

test('the portal unmuting during an ad does not end the ad silence, and the ad ending keeps the portal mute', () => {
  const sound = new Sound()
  sound.setAdMute(true)
  sound.setPortalMute(true)
  sound.setPortalMute(false)
  assert.equal(sound.silent, true)
  sound.setAdMute(false)
  assert.equal(sound.silent, false)

  sound.setPortalMute(true)
  sound.setAdMute(true)
  sound.setAdMute(false)
  assert.equal(sound.silent, true)
})
