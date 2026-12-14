(() => {
  'use strict'
  const shuffle = values => {
    const a = [...values]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  function groups(names, n) {
    if (n > names.length) throw Error('Choose no more groups than students.')
    const teams = Array.from({length:n}, () => [])
    shuffle(names).forEach((name, i) => teams[i % n].push(name))
    return teams
  }
  function score(total, wrong) {
    if (wrong > total) throw Error('Questions missed cannot exceed the total.')
    return (100 * (total - wrong) / total).toFixed(1) + '%'
  }
  function pairs(lines) {
    return lines.map((line, i) => {
      const fields = line.split('|').map(v => v.trim())
      if (fields.length !== 2 || fields.some(v => !v || v.length > 65))
        throw Error('Card ' + (i + 1) + ' needs a question | answer, up to 65 characters per side.')
      return fields
    })
  }
  const clock = s => [Math.floor(s / 60), s % 60].map(v => String(v).padStart(2,'0')).join(':')
  if (typeof document === 'undefined') {
    module.exports = {shuffle, groups, score, pairs, clock}
    return
  }
  const $ = id => document.getElementById(id)
  const app = document.querySelector('.tk')
  const form = app.querySelector('form')
  const result = $('result')
  const say = message => { $('feedback').textContent = message }
  const value = id => $(id).value.trim()
  function add(parent, tag, text = '', cls = '') {
    const item = document.createElement(tag)
    item.className = cls
    item.textContent = text
    parent.append(item)
    return item
  }
  function number(id) {
    const field = $(id)
    if (!field.checkValidity()) throw Error(field.parentElement.textContent + ' must be a whole number from ' + field.min + ' to ' + field.max + '.')
    return field.valueAsNumber
  }
  function entries(max, limit) {
    const lines = value('entries').split(/\r?\n/).map(v => v.trim()).filter(Boolean)
    if (!lines.length || lines.length > max) throw Error('Enter between 1 and ' + max + ' lines.')
    if (lines.some(v => v.length > limit)) throw Error('Keep each line to ' + limit + ' characters or fewer.')
    return lines
  }
  function roster() {
    const names = entries(60, 32)
    if (new Set(names.map(n => n.toLowerCase())).size !== names.length)
      throw Error('Add initials to distinguish students with the same name.')
    return names
  }
  function renderGroups() {
    const teams = groups(roster(), number('count'))
    add(result,'h2','Class groups')
    const grid = add(result,'div','','teams')
    teams.forEach((team,i) => {
      const card = add(grid,'section')
      add(card,'h3','Group ' + (i + 1))
      team.forEach(name => add(card,'div',name))
    })
    say(teams.flat().length + ' students in ' + teams.length + ' groups.')
  }
  function seats(mix) {
    const names = mix ? shuffle(roster()) : roster()
    const cols = number('count')
    while (names.length % cols) names.push('')
    add(result,'h2','Front of classroom')
    const grid = add(result,'div','','desks')
    grid.style.setProperty('--cols',cols)
    let first = null
    function paint() {
      grid.replaceChildren()
      names.forEach((name,i) => {
        const desk = add(grid,'button',name || '—')
        desk.type = 'button'
        desk.setAttribute('aria-label','Seat ' + (i+1) + ', ' + (name || 'empty'))
        desk.setAttribute('aria-pressed', String(first === i))
        desk.onclick = () => {
          if (first === null) {
            first = i
            say('Select a second desk to swap, or the same desk to cancel.')
          } else {
            const previous = first
            ;[names[i], names[first]] = [names[first], names[i]]
            first = null
            say(previous === i ? 'Selection canceled.' : 'Seats swapped.')
          }
          paint()
          grid.children[i].focus()
        }
      })
    }
    paint()
    say('Select two desks to swap their positions.')
  }
  function spell(key) {
    const words = entries(30,35)
    add(result,'h2',(value('title') || 'Spelling test') + (key ? ' — Answer key' : ''))
    if (!key) add(result,'p','Name _____________________   Date ____________')
    const list = add(result,'ol','','spelling')
    words.forEach(word => add(list,'li',key ? word : '\u00a0'))
    $('answers').textContent = key ? 'Show blank test' : 'Show answer key'
    $('answers').setAttribute('aria-pressed',String(key))
    say(words.length + (key ? ' answers. Teacher copy shown.' : ' words. Student copy shown.'))
  }
  function cards() {
    const deck = pairs(entries(30,140))
    deck.forEach(pair => {
      const card = add(result,'div','','fold-card')
      pair.forEach(side => add(card,'div',side))
    })
    say(deck.length + ' cards. Cut along solid borders and fold along dotted lines.')
  }
  function grades() {
    const total = number('total'), wrong = number('missed')
    const percent = score(total, wrong)
    add(result,'h2',(total-wrong)+' / '+total+' correct · '+percent)
    const table = add(result,'table')
    const head = table.createTHead().insertRow()
    for (const label of ['Missed','Correct','Score']) add(head,'th',label).scope='col'
    const body = table.createTBody()
    for (let i=0; i<=total; i++) {
      const row = body.insertRow()
      if (i === wrong) row.className = 'current'
      for (const cell of [i,total-i,score(total,i)]) add(row,'td',cell)
    }
    say('Score ' + percent)
  }
  function award() {
    if (!value('award')) throw Error('Enter an award title.')
    const cert = add(result,'section','','certificate')
    add(cert,'div','✦  ✦  ✦')
    add(cert,'p','CERTIFICATE OF ACHIEVEMENT')
    add(cert,'h2',value('award'))
    add(cert,'p','Presented to')
    add(cert,'h3',value('who') || '________________')
    add(cert,'p',value('reason'))
    add(cert,'div',(value('issuer') || '________________')+'   ·   '+(value('date') || '____________'))
    say('Ready to print. Blank fields leave room to write by hand.')
  }
  function timer() {
    let state='ready', remaining=0, end=0, handle
    const display = add(result,'div','','digits')
    display.setAttribute('role','timer')
    const show = () => { display.textContent=clock(Math.ceil(remaining / 1000)) }
    function reset() {
      clearInterval(handle)
      state='ready'
      $('go').textContent='Start'
      try {
        remaining=1000*(60*number('mins')+number('secs'))
        if (!remaining) throw Error('Set at least one second.')
        show()
        say('Ready')
      } catch (error) {
        remaining=0
        display.textContent='--:--'
        say(error.message)
      }
    }
    function tick() {
      remaining=Math.max(0,end-Date.now())
      show()
      if (!remaining) {
        clearInterval(handle)
        state='done'
        $('go').textContent='Start again'
        say('Time is up!')
      }
    }
    form.oninput=reset
    form.onsubmit=e=>{
      e.preventDefault()
      if (state==='running') {
        clearInterval(handle)
        tick()
        if (remaining) {
          state='paused'
          $('go').textContent='Resume'
          say('Paused')
        }
        return
      }
      if (state!=='paused') reset()
      if (!remaining) return
      end=Date.now()+remaining
      state='running'
      $('go').textContent='Pause'
      say('Counting down')
      handle=setInterval(tick,200)
    }
    $('reset').onclick=reset
    $('screen').hidden=!document.fullscreenEnabled
    $('screen').onclick=async()=>{
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await app.requestFullscreen()
      } catch { say('Full screen is unavailable in this browser.') }
    }
    document.addEventListener('fullscreenchange',()=>{$('screen').textContent=document.fullscreenElement?'Exit full screen':'Full screen'})
    window.addEventListener('pagehide',reset)
    reset()
  }
  if (app.id==='classroom-timer') return timer()
  const render = {
    'random-group-generator':renderGroups, 'seating-chart-maker':seats,
    'spelling-test-generator':spell, 'flashcard-maker':cards,
    'grading-calculator':grades, 'certificate-maker':award
  }[app.id]
  function invalidate() {
    result.replaceChildren()
    $('print').disabled=true
    if ($('answers')) $('answers').disabled=true
    say('Update the preview before printing.')
  }
  function run(option=false) {
    invalidate()
    try {
      render(option)
      $('print').disabled=false
      if ($('answers')) $('answers').disabled=false
    } catch (error) { result.replaceChildren(); say(error.message) }
  }
  form.oninput=invalidate
  form.onsubmit=e=>{e.preventDefault();run()}
  $('print').onclick=()=>window.print()
  if ($('mix')) $('mix').onclick=()=>run(true)
  if ($('answers')) $('answers').onclick=()=>run($('answers').getAttribute('aria-pressed')!=='true')
  function clear() {
    for (const field of form.querySelectorAll('textarea,input:not([type=number])')) field.value=''
    invalidate()
    say('Cleared.')
  }
  $('clear').onclick=()=>{
    if (app.id==='grading-calculator') { form.reset(); run() }
    else clear()
  }
  if (app.id==='grading-calculator') $('clear').textContent='Reset'
  window.addEventListener('pagehide',clear)
  run()
})()
