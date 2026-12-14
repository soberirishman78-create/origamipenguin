(() => {
  const el = id => document.getElementById(id)
  const random = n => Math.floor(Math.random()*n)
  const say = text => { el('notice').textContent = text }
  if (el('names')) {
    let pool = null
    const reset = () => {
      pool = null
      say('Ready for a new round')
      el('make').disabled = false
    }
    el('names').oninput = reset
    el('reset').onclick = reset
    el('clear').onclick = window.onpagehide = () => {
      el('names').value = ''
      reset()
    }
    el('make').onclick = () => {
      if (!pool) {
        const list = el('names').value.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
        if (!list.length || list.length > 100) return say('Enter 1 to 100 names.')
        if (new Set(list.map(s=>s.toLowerCase())).size !== list.length)
          return say('Add an initial to distinguish repeated names.')
        pool = list
      }
      const pick = pool.splice(random(pool.length),1)[0]
      say(pick + (pool.length ? ' · '+pool.length+' left' : ' · Round complete'))
      el('make').disabled = !pool.length
    }
    return
  }

  function puzzle() {
    const words = el('words').value.toUpperCase().split(/[,\n]/).map(s=>s.trim()).filter(Boolean)
    if (!words.length || words.length>12 || words.some(w=>!/^[A-Z]{2,12}$/.test(w)) || new Set(words).size!==words.length)
      throw Error('Use 1–12 different words of 2–12 letters each. Separate them with commas or new lines.')
    const grid = Array(144).fill('')
    const used = new Set()
    const rows = Array.from({length:12},(_,i)=>i)
    for (const word of [...words].sort((a,b)=>b.length-a.length)) {
      const options = []
      for (const step of [1,12]) for(let start=0;start<144;start++) {
        if (step===1 && start%12+word.length>12) continue
        if ([...word].every((c,k)=>['',c].includes(grid[start+k*step]))) options.push([start,step])
      }
      // A fresh horizontal row always fits if a dense mixed layout fails.
      if (!options.length) {
        grid.fill('')
        used.clear()
        for (const w of words) {
          const start = rows.splice(random(rows.length),1)[0]*12+random(13-w.length)
          ;[...w].forEach((c,i)=>{grid[start+i]=c;used.add(start+i)})
        }
        break
      }
      const [start,step] = options[random(options.length)]
      ;[...word].forEach((c,i)=>{grid[start+i*step]=c;used.add(start+i*step)})
    }
    const letters = grid.map(c=>c||String.fromCharCode(65+random(26)))
    return key=>'<h2>Word search</h2><p>Look right and down. Find each word once.</p><div class="grid">'+
      letters.map((c,i)=>'<span class="'+(key&&used.has(i)?'found':'')+'">'+c+'</span>').join('')+'</div><p>'+words.join(' · ')+'</p>'
  }

  function worksheet() {
    const n = Number(el('limit').value)
    const op = el('op').selectedIndex
    const problems = Array.from({length:20},()=>{
      const a = random(n)+1, b = random(op===0?n-a+1:n)+(op===0?0:1)
      return [[a,'+',b,a+b],[Math.max(a,b),'−',Math.min(a,b),Math.abs(a-b)],
              [a,'×',b,a*b],[a*b,'÷',b,a]][op]
    })
    return key=>'<h2>'+el('op').value+' practice</h2><div class="sums">'+
      problems.map(([a,sign,b,result])=>'<span>'+a+' '+sign+' '+b+' = '+(key?result:'____')+'</span>').join('')+'</div>'
  }

  let render, key
  function show() {
    el('sheet').innerHTML = (key?'<strong>Answer key</strong>':'Name ____________________')+render(key)+'<small>OrigamiPenguin.com</small>'
    el('key').textContent = key?'Hide answers':'Show answers'
    el('print').textContent = key?'Print answer key':'Print worksheet'
  }
  function invalidate() {
    el('sheet').replaceChildren()
    el('key').disabled = el('print').disabled = true
    say('Use the Make button to update your page.')
  }
  el('make').onclick = () => {
    invalidate()
    try { render = el('words')?puzzle():worksheet() }
    catch (error) { return say(error.message) }
    key = false
    el('key').disabled = el('print').disabled = false
    show()
    say('Ready to print. Check the page before sharing it with students.')
  }
  document.querySelectorAll('.studio textarea,.studio select').forEach(field=>field.oninput=invalidate)
  el('key').onclick = () => { key=!key; show() }
  el('print').onclick = () => window.print()
  el('make').click()
})()
