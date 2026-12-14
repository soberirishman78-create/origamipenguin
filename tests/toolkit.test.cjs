const test = require('node:test')
const assert = require('node:assert/strict')
const {shuffle,groups,score,pairs,clock} = require('../js/toolkit.js')
test('Each student appears once and group sizes differ by at most one',()=>{
  for(let size=1; size<=60; size++){
    const names = Array.from({length:size},(_,i)=>String(i))
    for(let n=1;n<=size;n++) {
      const teams=groups(names,n)
      const lengths=teams.map(t=>t.length)
      assert.equal(teams.length,n)
      assert.ok(Math.max(...lengths)-Math.min(...lengths)<=1)
      assert.deepEqual(teams.flat().sort(),[...names].sort())
    }
  }
  assert.throws(()=>groups(['a'],2))
})
test('Shuffling leaves original order intact',()=>{
  const list=['A','B','C']
  assert.deepEqual(shuffle(list).sort(),list)
  assert.deepEqual(list,['A','B','C'])
})
test('Grade boundaries, rounding and invalid inputs',()=>{
  assert.equal(score(20,2),'90.0%')
  assert.equal(score(3,1),'66.7%')
  assert.equal(score(200,200),'0.0%')
  assert.equal(score(1,0),'100.0%')
  assert.throws(()=>score(10,11))
})
test('Flashcards preserve text and reject incomplete or ambiguous cards',()=>{
  assert.deepEqual(pairs(['  1 < 2 | true ']),[['1 < 2','true']])
  for(const bad of ['a','a |','| b','a|b|c','a'.repeat(66)+'|b']) assert.throws(()=>pairs([bad]))
})
test('Countdown formatting',()=>{
  assert.equal(clock(0),'00:00')
  assert.equal(clock(59),'00:59')
  assert.equal(clock(60),'01:00')
  assert.equal(clock(10859),'180:59')
})
