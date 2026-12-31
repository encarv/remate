import assert from 'node:assert/strict'
import {createGame,step,launchArc,assign} from '../src/sim.js'

function trial(serve, lead, quick = false, button = 'x', depth = 0) {
  const g = createGame({seed: 3})
  if (!serve) {
    Object.assign(g,{state:'rally',lastTeam:0,lastPlayer:g.players[5],touches:2,hitter:g.players[0]})
    Object.assign(g.ball,{x:1.2,y:2.1,z:1.1})
    launchArc(g.ball,-3.3,3.15,1,5.2)
    assign(g)
    g.plan.quick = quick
    Object.assign(g.plan.player,{x:-3.3,z:4})
  }
  let pressed = false, released = false
  for (let i=0;i<1200;i++) {
    const inp = {mx:0,mz:0}
    const target = serve ? g.toss : g.plan
    if (serve && !pressed && !target) inp.press = button
    else if (target && !released && target.at - g.time <= lead) { // a serve is let go, a hit is pressed
      inp[serve ? 'release' : 'press'] = button
      released = true
    }
    inp.mz = released && !inp.release && !inp.press ? depth : -depth
    step(g,1/120,inp)
    if (serve && g.toss) pressed = true
    const result = g.events.splice(0).find(e=>['touch','serve','point'].includes(e.type))
    if (result) {
      const b = g.ball
      const t = (b.vy + Math.sqrt(b.vy ** 2 + 19.62 * (b.y - 0.105))) / 9.81
      return {...result, landing:b.z + b.vz*t}
    }
  }
  assert.fail('No contact')
}
for (const serve of [true,false]) {
  const full = trial(serve,0.12), soft = trial(serve,serve ? 0.6 : 0.3)
  assert.equal(full.zone,'green')
  assert.ok(full.speed > soft.speed)
  assert.equal(trial(serve,-1).type,serve ? 'point' : 'touch')
}
assert.equal(trial(false,-1).kind,'tip')
assert.equal(trial(false,0.12,true).kind,'spike')
for (const [button,kind] of [['x','spike'],['sq','placed'],['tri','tip']]) {
  const shot = trial(false,0.12,false,button)
  assert.equal(shot.kind,kind)
  assert.equal(trial(true,0.12,false,button).button,button)
}
for (const depth of [-1,0,1]) {
  const shot = trial(false,0.12,false,'x',depth)
  // A short one at full power is a gamble around its target, the others go where they are aimed.
  assert.ok(Math.abs(shot.landing + 6 + 2.5 * depth) < (depth < 0 ? 2.5 : 0.1), 'the press locks the intended depth')
}
console.log('Charge controls passed')
