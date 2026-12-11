/* Askı — tablet + telefon uygulaması. Çerçeve yok, tek dosya, düşük bellek. */
{
const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const ls = {
  get (k, d) { try { const v = localStorage.getItem('aski.' + k); return v == null ? d : JSON.parse(v) } catch { return d } },
  set (k, v) { try { localStorage.setItem('aski.' + k, JSON.stringify(v)) } catch {} }
}
const LITE = document.documentElement.classList.contains('lite')

/* ── Türler ve kalınlık ─────────────────────────────────────── */
const CATS = {
  ust: { label: 'Üst', icon: '<path d="M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/>' },
  alt: { label: 'Alt', icon: '<path d="M7 3h10l1 18h-4l-2-11-2 11H6z"/>' },
  elbise: { label: 'Elbise', icon: '<path d="M9 3h6l-1 4 4 14H6l4-14z"/>' },
  dis: { label: 'Dış giyim', icon: '<path d="M8 3 4 6v15h5V9M16 3l4 3v15h-5V9M8 3l4 5 4-5M12 8v13"/>' },
  ayakkabi: { label: 'Ayakkabı', icon: '<path d="M3 17v-5c3 0 5-2 6-4l3 2c2 1.5 5 2.5 8 3 1 .3 1 4 0 4H3zM3 17h17"/>' },
  corap: { label: 'Çorap', icon: '<path d="M8 3h6v9l4 4a3 3 0 0 1-4.2 4.2L9 15.4A3 3 0 0 1 8 13.2zM8 7h6"/>' },
  basortu: { label: 'Başörtü', icon: '<path d="M12 3a6.5 6.5 0 0 0-6.5 6.5V14c0 3-1.5 5-2.5 7h18c-1-2-2.5-4-2.5-7V9.5A6.5 6.5 0 0 0 12 3z"/><path d="M12 7.5a3 3 0 0 0-3 3V12a3 3 0 0 0 6 0v-1.5a3 3 0 0 0-3-3z"/>' },
  aksesuar: { label: 'Aksesuar', icon: '<path d="M4 16c0-5 3.5-9 8-9s8 4 8 9M2 16h20M12 7V5"/>' }
}
const ROLE = { dis: 'Dış katman', ust: 'Üst', alt: 'Alt', elbise: 'Elbise', ayakkabi: 'Ayakkabı', aksesuar: 'Aksesuar', corap: 'Çorap', basortu: 'Başörtü' }
const WARM = [null,
  ['Çok ince', 'Yazlık tişört, şort, sandalet gibi'],
  ['İnce', 'Gömlek, keten pantolon, ince ceket gibi'],
  ['Orta', 'Sweatshirt, kot, triko, trençkot gibi'],
  ['Kalın', 'Kazak, kaban, bot, yün atkı gibi'],
  ['Çok kalın', 'Şişme mont, yün palto, kar botu gibi']]
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${CATS[k].icon}</svg>`
const warmBars = w => `<span class="warmth" title="Kalınlık ${w}/5" aria-label="Kalınlık ${w}/5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= w ? 'on' : ''}"></i>`).join('')}</span>`

/* ── Örnek giysiler (sunucu yokken): SVG çizimler ──────────── */
const SHAPES = {
  tisort: 'M30 15 45 10Q50 18 55 10L70 15 88 32 78 44 70 38 70 105 30 105 30 38 22 44 12 32Z',
  kazak: 'M30 15 45 10Q50 18 55 10L70 15 84 30 92 88 80 90 72 45 72 105 28 105 28 45 20 90 8 88 16 30Z',
  mont: 'M30 10 44 6 50 20 56 6 70 10 86 28 94 100 80 102 74 50 74 114 26 114 26 50 20 102 6 100 14 28Z',
  ceket: 'M32 12 44 8 50 22 56 8 68 12 84 28 90 92 78 94 72 48 72 100 28 100 28 48 22 94 10 92 16 28Z',
  pantolon: 'M28 10 72 10 76 112 56 112 50 40 44 112 24 112Z',
  sort: 'M26 30 74 30 78 80 54 82 50 55 46 82 22 80Z',
  elbise: 'M38 10 62 10 60 30 70 45 84 110 16 110 30 45 40 30Z',
  spor: 'M14 78 14 56Q30 58 40 44L52 50Q70 62 86 66Q92 70 90 82L14 82Z',
  bot: 'M30 22 56 22 56 66Q78 70 86 78L86 94 30 94Z',
  sandalet: 'M16 80Q16 70 30 70L86 70Q92 72 90 80ZM36 70 46 52M60 70 52 52',
  atki: 'M20 30Q50 44 80 30L80 44Q62 54 60 56L64 104 50 104 46 58Q30 50 20 44Z',
  bere: 'M22 82Q22 34 50 32Q78 34 78 82ZM20 72H80V86H20Z',
  sapka: 'M8 74Q50 92 92 74Q86 66 72 66Q70 40 50 40Q30 40 28 66Q14 66 8 74Z',
  corap: 'M38 10 62 10 62 70 82 86Q90 96 80 104Q72 110 62 102L40 84Q36 80 38 74Z',
  basortu: 'M50 12Q78 12 80 46L82 70Q86 94 96 110L4 110Q14 94 18 70L20 46Q22 12 50 12ZM50 30Q35 30 35 50Q35 72 50 74Q65 72 65 50Q65 30 50 30Z'
}
function art (shape, color) {
  const lines = shape === 'mont' ? '<path d="M50 20V114M34 40H44M56 40H66M28 70H72" stroke="rgba(0,0,0,.18)" stroke-width="2" fill="none"/>' :
    shape === 'ceket' ? '<path d="M50 22V100" stroke="rgba(0,0,0,.2)" stroke-width="2"/><circle cx="54" cy="44" r="2" fill="rgba(0,0,0,.25)"/><circle cx="54" cy="64" r="2" fill="rgba(0,0,0,.25)"/>' :
    shape === 'kazak' ? '<path d="M28 98H72M30 102H70" stroke="rgba(0,0,0,.15)" stroke-width="2"/>' :
    shape === 'spor' ? '<path d="M14 82H90" stroke="rgba(0,0,0,.25)" stroke-width="6"/>' :
    shape === 'pantolon' ? '<path d="M28 18H72" stroke="rgba(0,0,0,.15)" stroke-width="2"/>' : ''
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><path d="${SHAPES[shape]}" fill="${color}" fill-rule="evenodd" stroke="rgba(0,0,0,.22)" stroke-width="1.5" stroke-linejoin="round"/>${lines}</svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}
const DEMO_ROWS = [
  ['Beyaz tişört', 'ust', 1, '#f1f1ec', 'tisort', ['spor']],
  ['Adaçayı tişört', 'ust', 1, '#9cb79f', 'tisort', []],
  ['Bej triko', 'ust', 3, '#d8c3a5', 'kazak', []],
  ['Lacivert kalın kazak', 'ust', 4, '#2b3a55', 'kazak', []],
  ['Kot pantolon', 'alt', 3, '#3d5a80', 'pantolon', []],
  ['Bej keten pantolon', 'alt', 2, '#d9cbb0', 'pantolon', ['resmi']],
  ['Siyah şort', 'alt', 1, '#2a2a2a', 'sort', ['spor']],
  ['Yazlık elbise', 'elbise', 1, '#e7a6a1', 'elbise', []],
  ['Denim ceket', 'dis', 2, '#6c8fb8', 'ceket', []],
  ['Haki trençkot', 'dis', 3, '#a08f6a', 'ceket', ['su']],
  ['Siyah şişme mont', 'dis', 5, '#1f2326', 'mont', ['su']],
  ['Beyaz spor ayakkabı', 'ayakkabi', 2, '#efefef', 'spor', ['spor']],
  ['Kahve bot', 'ayakkabi', 4, '#6b4a32', 'bot', ['su']],
  ['Taba sandalet', 'ayakkabi', 1, '#c69c6d', 'sandalet', []],
  ['Gri yün atkı', 'aksesuar', 4, '#8a8f96', 'atki', []],
  ['Yeşil bere', 'aksesuar', 4, '#5c6f5a', 'bere', []],
  ['Hasır şapka', 'aksesuar', 1, '#d8bf8a', 'sapka', []],
  ['Beyaz pamuk çorap', 'corap', 2, '#f4f4f0', 'corap', ['spor']],
  ['Gri yün çorap', 'corap', 4, '#8f949b', 'corap', []]
]
const demoItem = (pid, pre) => ([name, cat, warmth, color, shape, tags], i) => ({ id: pre + i, profile: pid, name, cat, warmth, color, tags, photo: art(shape, color), added: i, demo: true })
// İki örnek profil: Deniz ve başörtülü Zeynep
const DEMO = [
  ...DEMO_ROWS.map(demoItem('pdemo', 'demo')),
  ...[...DEMO_ROWS.filter(r => !['Siyah şort', 'Hasır şapka'].includes(r[0])),
    ['İnce mint başörtü', 'basortu', 1, '#a9d4c2', 'basortu', []],
    ['Vizon şal başörtü', 'basortu', 3, '#b8a596', 'basortu', []],
    ['Siyah yün başörtü', 'basortu', 4, '#26282b', 'basortu', []]
  ].map(demoItem('pdemo2', 'demoz'))
]

/* ── Depo: sunucu varsa ortak dolap, yoksa bu cihazda örnek mod ── */
const PCOLORS = ['#16a34a', '#0e7490', '#84cc16', '#d97706', '#7c3aed', '#64748b']
const store = {
  mode: 'local', items: [], profiles: [], info: null, subs: new Set(),
  emit (ev) { this.subs.forEach(f => f(ev)) },
  async init () {
    try {
      const r = await fetch('api/info', { cache: 'no-store' })
      const j = r.ok && (r.headers.get('content-type') || '').includes('json') ? await r.json() : null
      if (j && j.app === 'aski') { this.mode = 'server'; this.info = j }
    } catch {}
    if (this.mode === 'server') {
      this.items = await (await fetch('api/clothes', { cache: 'no-store' })).json()
      this.profiles = await (await fetch('api/profiles', { cache: 'no-store' })).json()
      this.live()
    } else {
      this.items = [...await idb.all(), ...DEMO.filter(d => !ls.get('hidden', []).includes(d.id))]
      this.items.sort((a, b) => b.added - a.added)
      this.profiles = ls.get('profiles', [{ id: 'pdemo', name: 'Deniz', color: '#16a34a' }, { id: 'pdemo2', name: 'Zeynep', color: '#7c3aed' }])
      try { this.bc = new BroadcastChannel('aski'); this.bc.onmessage = e => this.apply(e.data) } catch {}
      setLive('ok', 'Örnek mod')
    }
  },
  live () {
    if (!window.EventSource) { setInterval(() => this.refresh(), 15000); setLive('ok', 'Bağlı'); return }
    const es = new EventSource('api/events')
    es.onopen = () => { setLive('ok', 'Telefonlar bağlanabilir'); this.refresh() }
    es.onerror = () => setLive('off', 'Bağlantı koptu, deneniyor')
    es.addEventListener('added', e => this.apply({ type: 'added', item: JSON.parse(e.data) }))
    es.addEventListener('removed', e => this.apply({ type: 'removed', id: JSON.parse(e.data).id }))
    es.addEventListener('profile', e => this.apply({ type: 'profile', ...JSON.parse(e.data) }))
  },
  async refresh () {
    try {
      this.items = await (await fetch('api/clothes', { cache: 'no-store' })).json()
      this.profiles = await (await fetch('api/profiles', { cache: 'no-store' })).json()
      this.emit({ type: 'reset' })
    } catch {}
  },
  apply (ev) {
    if (ev.type === 'added' && !this.items.some(i => i.id === ev.item.id)) this.items.unshift(ev.item)
    if (ev.type === 'removed') this.items = this.items.filter(i => i.id !== ev.id)
    if (ev.type === 'profile') {
      this.profiles = ev.profiles
      if (ev.removed) this.items = this.items.filter(i => i.profile !== ev.removed)
    }
    this.emit(ev)
  },
  upload (item, onProgress) {
    if (this.mode === 'local') {
      return new Promise(res => {
        let p = 0
        const t = setInterval(() => {
          p += 25; onProgress(p)
          if (p >= 100) {
            clearInterval(t)
            const it = { ...item, id: 'l' + Date.now().toString(36), added: Date.now() }
            idb.put(it).then(() => { this.apply({ type: 'added', item: it }); this.bc && this.bc.postMessage({ type: 'added', item: it }); res(it) })
          }
        }, 120)
      })
    }
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest()
      x.open('POST', 'api/clothes')
      x.setRequestHeader('Content-Type', 'application/json')
      x.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total * 96)
      x.onload = () => x.status === 201 ? (onProgress(100), res(JSON.parse(x.responseText))) : rej(new Error((JSON.parse(x.responseText || '{}').error) || 'Yüklenemedi'))
      x.onerror = () => rej(new Error('Tablete ulaşılamadı. Aynı Wi-Fi’da mısın?'))
      x.send(JSON.stringify(item))
    })
  },
  async addProfile (name, color) {
    if (this.mode === 'server') {
      const r = await fetch('api/profiles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, color }) })
      const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Oluşturulamadı')
      if (!this.profiles.some(p => p.id === j.id)) this.profiles.push(j)
      return j
    }
    const prof = { id: 'p' + Math.random().toString(16).slice(2, 10), name, color }
    const profiles = [...this.profiles, prof]
    ls.set('profiles', profiles)
    this.apply({ type: 'profile', profiles }); this.bc && this.bc.postMessage({ type: 'profile', profiles })
    return prof
  },
  async removeProfile (id) {
    if (this.mode === 'server') {
      const r = await fetch('api/profiles/' + encodeURIComponent(id), { method: 'DELETE' })
      if (!r.ok) throw new Error('Silinemedi')
    } else {
      for (const it of this.items.filter(i => i.profile === id)) it.demo ? ls.set('hidden', [...ls.get('hidden', []), it.id]) : await idb.del(it.id)
      ls.set('profiles', this.profiles.filter(p => p.id !== id))
    }
    const ev = { type: 'profile', profiles: this.profiles.filter(p => p.id !== id), removed: id }
    this.apply(ev); this.bc && this.bc.postMessage(ev)
  },
  async remove (id) {
    if (this.mode === 'server') {
      const r = await fetch('api/clothes/' + encodeURIComponent(id), { method: 'DELETE' })
      if (!r.ok) throw new Error('Silinemedi')
    } else if (id.startsWith('demo')) ls.set('hidden', [...ls.get('hidden', []), id])
    else await idb.del(id)
    this.apply({ type: 'removed', id })
    this.bc && this.bc.postMessage({ type: 'removed', id })
  }
}

const idb = (() => {
  let dbp
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('aski', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('clothes', { keyPath: 'id' })
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error)
  }))
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('clothes', mode); const q = fn(t.objectStore('clothes')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error) }) }
  return {
    all: () => tx('readonly', s => s.getAll()).catch(() => []),
    put: it => tx('readwrite', s => s.put(it)).catch(() => {}),
    del: id => tx('readwrite', s => s.delete(id)).catch(() => {})
  }
})()

function setLive (state, text) {
  const d = $('#liveDot'); if (!d) return
  d.style.background = state === 'ok' ? '' : 'var(--warning)'
  $('#liveText').textContent = text
  $('#pConn').textContent = store.mode === 'server' ? (state === 'ok' ? 'Tablete bağlı' : 'Bağlantı yok') : 'Örnek mod'
}

/* ── Hava durumu (Open-Meteo, anahtar gerekmez) ─────────────── */
const CODES = [
  [[0], 'Açık', 'sun'], [[1, 2], 'Parçalı bulutlu', 'part'], [[3], 'Kapalı', 'cloud'], [[45, 48], 'Sisli', 'fog'],
  [[51, 53, 55, 56, 57], 'Çisenti', 'rain'], [[61, 63, 65, 66, 67, 80, 81, 82], 'Yağmurlu', 'rain'],
  [[71, 73, 75, 77, 85, 86], 'Karlı', 'snow'], [[95, 96, 99], 'Fırtınalı', 'storm']]
const codeInfo = c => { for (const [list, txt, ic] of CODES) if (list.includes(c)) return { txt, ic }; return { txt: 'Değişken', ic: 'part' } }
const WICON = {
  sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  part: '<path d="M8 3v1.5M3.5 8H2M4.8 4.8l1 1M12.2 4.8l-1 1"/><path d="M5.5 11a3.5 3.5 0 0 1 6.6-1.9"/><path d="M17 20H8a4 4 0 1 1 1.2-7.8A5 5 0 0 1 19 13.5 3.3 3.3 0 0 1 17 20z"/>',
  cloud: '<path d="M17.5 19H8a5 5 0 1 1 1.4-9.8A6 6 0 0 1 21 13a3.5 3.5 0 0 1-3.5 6z"/>',
  fog: '<path d="M4 10h16M2 14h20M6 18h12M7 6h10"/>',
  rain: '<path d="M17.5 15H8a5 5 0 1 1 1.4-9.8A6 6 0 0 1 21 9a3.5 3.5 0 0 1-3.5 6z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  snow: '<path d="M17.5 14H8a5 5 0 1 1 1.4-9.8A6 6 0 0 1 21 8a3.5 3.5 0 0 1-3.5 6z"/><path d="M8 18h.01M12 17h.01M16 18h.01M10 21h.01M14 21h.01"/>',
  storm: '<path d="M17.5 14H8a5 5 0 1 1 1.4-9.8A6 6 0 0 1 21 8a3.5 3.5 0 0 1-3.5 6z"/><path d="m13 14-3 4h4l-3 4"/>'
}
const wsvg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${WICON[k]}</svg>`
const DEFAULT_CITY = { name: 'İstanbul', lat: 41.01, lon: 28.98 }

async function getForecast () {
  const city = ls.get('city', DEFAULT_CITY)
  const key = `${city.lat.toFixed(2)},${city.lon.toFixed(2)}`
  const cache = ls.get('wx', null)
  if (cache && cache.key === key && Date.now() - cache.at < 30 * 60e3) return { ...cache.data, city: city.name }
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
      '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m' +
      '&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max&timezone=auto&forecast_days=2'
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 8000)
    const j = await (await fetch(u, { signal: ctl.signal })).json(); clearTimeout(to)
    const data = { days: [0, 1].map(d => parseDay(j, d)), demo: false }
    ls.set('wx', { key, at: Date.now(), data })
    return { ...data, city: city.name }
  } catch {
    if (cache && cache.key === key) return { ...cache.data, city: city.name, stale: true }
    return { days: [0, 1].map(demoDay), demo: true, city: city.name }
  }
}

function parseDay (j, d) {
  const date = j.daily.time[d]
  const idx = j.hourly.time.map((t, i) => [t, i]).filter(([t]) => t.startsWith(date)).map(([, i]) => i)
  const day = idx.filter(i => { const h = +j.hourly.time[i].slice(11, 13); return h >= 8 && h <= 20 })
  const pick = k => day.map(i => j.hourly[k][i])
  return {
    date,
    temp: d === 0 ? j.current.temperature_2m : j.daily.temperature_2m_max[d],
    feelsNow: d === 0 ? j.current.apparent_temperature : null,
    feelsMin: Math.min(...pick('apparent_temperature')),
    feelsMax: Math.max(...pick('apparent_temperature')),
    min: j.daily.temperature_2m_min[d], max: j.daily.temperature_2m_max[d],
    rain: j.daily.precipitation_probability_max[d] ?? 0,
    wind: Math.max(...pick('wind_speed_10m')),
    uv: Math.round(j.daily.uv_index_max[d] ?? 0),
    code: d === 0 ? j.current.weather_code : j.daily.weather_code[d],
    hours: idx.filter(i => +j.hourly.time[i].slice(11, 13) % 2 === 0 && +j.hourly.time[i].slice(11, 13) >= 6)
      .map(i => ({ h: +j.hourly.time[i].slice(11, 13), t: j.hourly.temperature_2m[i], code: j.hourly.weather_code[i] }))
  }
}

// İnternet yokken (ya da önizlemede) mevsime göre gerçekçi örnek hava
function demoDay (d) {
  const now = new Date(); now.setDate(now.getDate() + d)
  const m = now.getMonth()
  const base = [7, 8, 10, 14, 19, 24, 27, 27, 23, 18, 13, 9][m] + (d ? -2 : 0)
  const rain = [m >= 10 || m <= 2 ? 65 : 20, 40][d]
  const hours = []
  for (let h = 6; h <= 22; h += 2) hours.push({ h, t: Math.round(base + 4 * Math.sin((h - 9) / 12 * Math.PI)), code: rain > 50 && h >= 14 ? 61 : (h < 10 ? 2 : 1) })
  return { date: '', temp: base + 1, feelsNow: base - 1, feelsMin: base - 4, feelsMax: base + 3, min: base - 3, max: base + 4, rain, wind: 18, uv: m >= 4 && m <= 8 ? 7 : 2, code: rain > 50 ? 61 : 2, hours }
}

function simDay () {
  const s = ls.get('sim', { t: 15, rain: false, wind: false, sun: false })
  const t = s.t
  const hours = []
  for (let h = 6; h <= 22; h += 2) hours.push({ h, t: Math.round(t + 3 * Math.sin((h - 9) / 12 * Math.PI)), code: s.rain ? 61 : s.sun ? 0 : 2 })
  return { date: '', temp: t, feelsNow: t - (s.wind ? 3 : 0), feelsMin: t - 3, feelsMax: t + 2, min: t - 3, max: t + 3, rain: s.rain ? 85 : 5, wind: s.wind ? 35 : 8, uv: s.sun ? 8 : 3, code: s.rain ? 61 : t < 1 ? 71 : s.sun ? 0 : 2, hours }
}

/* ── Tablet: Bugün ──────────────────────────────────────────── */
const state = { day: 0, reroll: 0, fx: null, outfit: null, filter: 'all', shown: LITE ? 36 : 96, pid: ls.get('profile', null) }
const me = () => store.profiles.find(p => p.id === state.pid)
const mine = () => store.items.filter(i => i.profile === state.pid)
const initial = n => (n || '?').trim().charAt(0).toLocaleUpperCase('tr') || '?'
const avatar = (p, cls = '') => `<span class="avatar ${cls}" style="--c:${esc(p.color)}" aria-hidden="true">${esc(initial(p.name))}</span>`
const histKey = () => 'hist.' + state.pid

// Renk adı (yapay zekânın önerdiği isim için)
const COLOR_NAMES = [['Siyah', '#1c1c1c'], ['Beyaz', '#f4f4f2'], ['Gri', '#8c8c8c'], ['Antrasit', '#3f4246'], ['Lacivert', '#22304f'], ['Mavi', '#3e6fb5'], ['Açık mavi', '#9cc3e6'],
  ['Kırmızı', '#c0262d'], ['Bordo', '#6d1f2b'], ['Pembe', '#e79bb0'], ['Mor', '#6a3d8f'], ['Yeşil', '#2f7d45'], ['Haki', '#7a7553'], ['Mint', '#a8d8c2'],
  ['Sarı', '#e8c33a'], ['Turuncu', '#e07a2c'], ['Bej', '#d6c3a3'], ['Krem', '#efe6d2'], ['Kahverengi', '#6b4a32'], ['Taba', '#b07a46'], ['Vizon', '#a89584']]
function colorName (hex) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
  const a = rgb(hex); let best = null
  for (const [n, h] of COLOR_NAMES) { const b = rgb(h); const d = (a[0] - b[0]) ** 2 * 0.3 + (a[1] - b[1]) ** 2 * 0.59 + (a[2] - b[2]) ** 2 * 0.11; if (!best || d < best.d) best = { n, d } }
  return best.n
}

function dayNum () { const n = new Date(); return n.getFullYear() * 400 + n.getMonth() * 32 + n.getDate() }
function localDate (off = 0) { const n = new Date(); n.setDate(n.getDate() + off); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}` }

function renderHeader () {
  const n = new Date()
  $('#today').textContent = n.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })
  const h = n.getHours()
  const name = $('#greet').dataset.name
  $('#greet').textContent = (h < 5 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar') + (name && name !== 'Örnek' ? ', ' + name : '')
}

function currentDay () {
  if (ls.get('simOn', false)) return { ...simDay(), sim: true }
  return state.fx ? state.fx.days[state.day] : null
}

function renderWeather () {
  const w = currentDay(); if (!w) return
  const c = codeInfo(w.code)
  $('#wIcon').innerHTML = wsvg(c.ic)
  $('#wTemp').textContent = Math.round(w.temp) + '°'
  $('#wDesc').textContent = `${c.txt} · ${Math.round(w.min)}° / ${Math.round(w.max)}°`
  $('#wFeels').textContent = Math.round(w.feelsNow ?? (w.feelsMin + w.feelsMax) / 2) + '°'
  $('#wRain').textContent = '%' + Math.round(w.rain)
  $('#wWind').innerHTML = Math.round(w.wind) + '<small> km/sa</small>'
  $('#wUv').textContent = w.uv
  const nowH = new Date().getHours()
  $('#wHours').innerHTML = w.hours.map(x => `<div class="${state.day === 0 && Math.abs(x.h - nowH) <= 1 && !w.sim ? 'now' : ''}"><span class="num">${String(x.h).padStart(2, '0')}:00</span>${wsvg(codeInfo(x.code).ic)}<b>${Math.round(x.t)}°</b></div>`).join('')
  $('#wCity').textContent = w.sim ? 'Deneme havası' : state.fx.city
  const demo = !w.sim && state.fx.demo
  $('#wDemo').hidden = !demo && !(state.fx.stale && !w.sim)
  $('#wDemo').textContent = demo ? 'Örnek hava · internet yok' : 'Son alınan hava'
}

function recentIds () {
  const hist = ls.get(histKey(), [])
  const cut = [localDate(-1), localDate(-2)]
  return hist.filter(h => cut.includes(h.d)).flatMap(h => h.ids)
}

function renderOutfit () {
  const w = currentDay(); if (!w) return
  const res = Stylist.suggest(mine(), w, { seed: dayNum() * 31 + state.day * 7 + state.reroll, recent: recentIds() })
  state.outfit = res
  $('#outfit h2').textContent = state.day ? 'Yarının kombini' : 'Bugünün kombini'
  const tower = $('#tower')
  if (!res.items.length) {
    tower.innerHTML = `<div class="empty"><svg viewBox="0 0 24 24"><path d="M12 6a2 2 0 1 1 2-2"/><path d="M12 6v1L3 13.5a1.4 1.4 0 0 0 .8 2.5h16.4a1.4 1.4 0 0 0 .8-2.5L12 7"/></svg><b>Dolap boş</b><span>Telefondan ilk giysini yükle.</span><a class="btn btn-glass press" href="#ekle">Nasıl eklerim?</a></div>`
  } else {
    tower.innerHTML = res.items.map(it => `<figure class="piece">
      <div class="photo"><img src="${esc(it.photo)}" alt="${esc(it.name || CATS[it.cat].label)}" decoding="async"><span class="photo-cap">${esc(ROLE[it.role])}</span></div>
      <figcaption><b>${esc(it.name || CATS[it.cat].label)}</b>${warmBars(it.warmth)}</figcaption></figure>`).join('')
  }
  $('#note').textContent = res.note
  Kloro.progress($('#fitTube'), res.items.length ? res.fit : 0, $('#fitPct'))
  $('#wear').disabled = !res.items.length
}

/* ── Tablet: Dolap ──────────────────────────────────────────── */
function renderFilters () {
  const items = mine()
  const counts = {}; items.forEach(i => { counts[i.cat] = (counts[i.cat] || 0) + 1 })
  const opts = [['all', 'Tümü', items.length], ...Object.keys(CATS).map(k => [k, CATS[k].label, counts[k] || 0])]
  $('#filters').innerHTML = opts.map(([k, l, n]) => `<button class="chip press" data-f="${k}" aria-pressed="${state.filter === k}">${l} <span class="num">${n}</span></button>`).join('')
  $('#countRail').textContent = items.length
}

function renderGrid (flashId) {
  renderFilters()
  const list = mine().filter(i => state.filter === 'all' || i.cat === state.filter)
  const shown = list.slice(0, state.shown)
  $('#grid').innerHTML = shown.length ? shown.map(it => `<button class="card-item press" data-id="${esc(it.id)}">
    <div class="photo${it.id === flashId ? ' new-flash' : ''}"><img src="${esc(it.photo)}" alt="" loading="lazy" decoding="async" width="300" height="400"><span class="photo-cap">${esc(CATS[it.cat].label)}${it.id === flashId ? ' · yeni' : ''}</span></div>
    <div class="meta"><b><span class="swatch" style="background:${esc(it.color)}"></span>${esc(it.name || CATS[it.cat].label)}</b>${warmBars(it.warmth)}</div></button>`).join('')
    : '<div class="empty"><b>Bu türde giysi yok</b><span>Telefondan yükleyebilirsin.</span></div>'
  $('#more').hidden = list.length <= state.shown
}

function openSheet (id) {
  const it = store.items.find(i => i.id === id); if (!it) return
  $('#sheetImg').src = it.photo
  $('#sheetTitle').textContent = it.name || CATS[it.cat].label
  const tags = { su: 'Su geçirmez', resmi: 'Resmi', spor: 'Spor' }
  $('#sheetMeta').textContent = `${CATS[it.cat].label} · Kalınlık ${it.warmth}/5 (${WARM[it.warmth][0]})${(it.tags || []).length ? ' · ' + it.tags.map(t => tags[t]).join(', ') : ''}`
  $('#sheetBg').hidden = false
  $('#sheetBg').dataset.id = id
  $('#sheetClose').focus()
}
const closeSheet = () => { $('#sheetBg').hidden = true; $('#sheetImg').removeAttribute('src') }

/* ── Tablet: Telefondan ekle ───────────────────────────────── */
let qrLoaded
function renderAdd () {
  const base = store.info && store.info.urls[0] ? store.info.urls[0] : location.href.split('#')[0]
  const url = base + '#telefon'
  $('#phoneUrl').textContent = url
  $('#demoHint').hidden = store.mode === 'server'
  qrLoaded = qrLoaded || new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = res; s.onerror = rej; document.head.append(s) })
  qrLoaded.then(() => {
    const q = qrcode(0, 'M'); q.addData(url); q.make()
    $('#qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })
  }).catch(() => { $('#qr').textContent = 'Karekod yüklenemedi' })
}

/* ── Tablet: Ayarlar ───────────────────────────────────────── */
function renderSettings () {
  const perf = ls.get('perf', 'auto')
  const seg = $('#perfSeg'); seg._kloro && seg._kloro.set(['auto', 'lite', 'full'].indexOf(perf), false)
  const mem = navigator.deviceMemory
  $('#perfInfo').textContent = (mem ? `Bu cihaz yaklaşık ${mem} GB bellek bildiriyor. ` : '') + `Şu an ${LITE ? 'hafif' : 'tam'} moddasın.`
  const s = ls.get('sim', { t: 15, rain: false, wind: false, sun: false })
  $('#simOn').checked = ls.get('simOn', false)
  $('#simT').value = s.t; $('#simTv').textContent = s.t + '°'; $('#simT').dispatchEvent(new Event('input'))
  $('#simRain').setAttribute('aria-pressed', s.rain); $('#simWind').setAttribute('aria-pressed', s.wind); $('#simSun').setAttribute('aria-pressed', s.sun)
}

/* ── Telefon ───────────────────────────────────────────────── */
const form = { cat: 'ust', warmth: 3, tags: new Set(), photo: null, color: '#888888', touched: {}, shot: 0 }

function renderPhoneControls () {
  $('#cats').innerHTML = Object.keys(CATS).map(k => `<button type="button" class="cat press" role="radio" data-cat="${k}" aria-checked="${form.cat === k}">${icon(k)}${CATS[k].label}</button>`).join('')
  $('#thick').innerHTML = [1, 2, 3, 4, 5].map(i => `<button type="button" role="radio" data-w="${i}" aria-checked="${form.warmth === i}" class="${i <= form.warmth ? 'fill' : ''}" aria-label="${WARM[i][0]}"><i style="height:${12 + i * 12}px"></i>${WARM[i][0]}</button>`).join('')
  $('#wLabel').textContent = `${form.warmth} · ${WARM[form.warmth][0]}`
  $('#wHint').textContent = WARM[form.warmth][1]
}

// Fotoğrafı telefonda küçült (≈40 KB) ve baskın rengini bul: tablete az veri, az RAM
async function processImage (file) {
  const MAX = 640
  let src, w, h, cleanup = () => {}
  try {
    src = await createImageBitmap(file, { imageOrientation: 'from-image' })
    w = src.width; h = src.height; cleanup = () => src.close()
  } catch {
    const url = URL.createObjectURL(file)
    src = new Image(); src.src = url; await src.decode()
    w = src.naturalWidth; h = src.naturalHeight; cleanup = () => URL.revokeObjectURL(url)
  }
  const k = Math.min(1, MAX / Math.max(w, h))
  const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k)
  const ctx = cv.getContext('2d'); ctx.drawImage(src, 0, 0, cv.width, cv.height); cleanup()
  const photo = cv.toDataURL('image/jpeg', 0.78)
  const color = dominant(cv)
  cv.width = cv.height = 0
  return { photo, color }
}

function dominant (cv) {
  const S = 40, c = document.createElement('canvas'); c.width = c.height = S
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0, S, S)
  const d = x.getImageData(0, 0, S, S).data
  const px = (i, j) => { const o = (j * S + i) * 4; return [d[o], d[o + 1], d[o + 2]] }
  // Kenarlardan arka plan rengini tahmin et, giysiyi ortada ara
  const edge = [0, 0, 0]; let en = 0
  for (let i = 0; i < S; i++) for (const p of [px(i, 0), px(i, S - 1), px(0, i), px(S - 1, i)]) { edge[0] += p[0]; edge[1] += p[1]; edge[2] += p[2]; en++ }
  edge.forEach((v, i) => { edge[i] = v / en })
  const buckets = new Map()
  for (let j = S * 0.15 | 0; j < S * 0.85; j++) for (let i = S * 0.2 | 0; i < S * 0.8; i++) {
    const p = px(i, j)
    if (Math.hypot(p[0] - edge[0], p[1] - edge[1], p[2] - edge[2]) < 45) continue
    const key = (p[0] >> 5) << 6 | (p[1] >> 5) << 3 | p[2] >> 5
    const b = buckets.get(key) || [0, 0, 0, 0]; b[0] += p[0]; b[1] += p[1]; b[2] += p[2]; b[3]++; buckets.set(key, b)
  }
  let top = null; for (const b of buckets.values()) if (!top || b[3] > top[3]) top = b
  const rgb = top ? top.slice(0, 3).map(v => v / top[3]) : edge
  return '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
}

async function onPick (file) {
  if (!file) return
  $('#upBtn').disabled = true
  $('#aiLine').hidden = true; form.shot++; form.touched = {}
  if (form.aiName && $('#nameIn').value === form.aiName) $('#nameIn').value = ''
  toast('Fotoğraf hazırlanıyor')
  try {
    const { photo, color } = await processImage(file)
    form.photo = photo; form.color = color
    const img = $('#preview'); img.src = photo; img.hidden = false
    $('#shotEmpty').hidden = true
    $('#colorDot').style.background = color; $('#colorCap').hidden = false
    $('#upBtn').disabled = false
    $('#toast').hidden = true
    await img.decode().catch(() => {})
    recognize(img)
  } catch {
    toast('Bu fotoğraf açılamadı, başka bir tane dene')
  }
}

// Yapay zekâ fotoğrafa bakar, türü/kalınlığı/adı önerir. Kullanıcının elle seçtiğine dokunmaz.
async function recognize (img) {
  const shot = ++form.shot
  const line = $('#aiLine')
  line.hidden = false
  line.innerHTML = '<span class="dot live"></span>Yapay zekâ giysiye bakıyor…'
  try {
    const hasHeadscarf = mine().some(i => i.cat === 'basortu')
    const r = await Classifier.classify(img, { hasHeadscarf })
    if (shot !== form.shot) return
    if (r.conf < 0.2) { line.innerHTML = '<span class="dot"></span>Emin olamadım, türünü aşağıdan sen seç.'; return }
    if (!form.touched.cat) form.cat = r.cat
    if (!form.touched.warmth) form.warmth = r.warmth
    if (!form.touched.tags) { form.tags = new Set(r.tags); $$('#tagChips .chip').forEach(c => c.setAttribute('aria-pressed', form.tags.has(c.dataset.tag))) }
    if (!$('#nameIn').value.trim()) $('#nameIn').value = form.aiName = `${colorName(form.color)} ${r.label.toLocaleLowerCase('tr')}`
    renderPhoneControls()
    line.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg>Bu bir <b>${esc(r.label)}</b> gibi görünüyor <span class="num">%${Math.round(r.conf * 100)}</span>. Türü ve kalınlığı seçtim, istersen değiştir.`
  } catch {
    if (shot === form.shot) line.innerHTML = '<span class="dot"></span>Yapay zekâ şu an açılamadı, türünü sen seç.'
  }
}

async function onUpload (e) {
  e.preventDefault()
  if (!form.photo) return
  const btn = $('#upBtn'); btn.disabled = true
  $('#upProg').hidden = false
  const prog = p => Kloro.progress($('#upTube'), p, $('#upPct'))
  prog(0)
  try {
    const it = await store.upload({ profile: state.pid, name: $('#nameIn').value.trim(), cat: form.cat, warmth: form.warmth, color: form.color, tags: [...form.tags], photo: form.photo }, prog)
    toast(`${it.name || CATS[it.cat].label} tablete gönderildi`, true)
    form.photo = null; form.tags.clear(); form.touched = {}; form.shot++; $('#aiLine').hidden = true
    $('#preview').hidden = true; $('#preview').removeAttribute('src'); $('#shotEmpty').hidden = false; $('#colorCap').hidden = true
    $('#nameIn').value = ''; $$('#tagChips .chip').forEach(c => c.setAttribute('aria-pressed', 'false'))
    $('#camIn').value = ''; $('#galIn').value = ''
    setTimeout(() => { $('#upProg').hidden = true }, 900)
  } catch (err) {
    toast(err.message)
    btn.disabled = false
    $('#upProg').hidden = true
  }
}

/* ── Ortak ─────────────────────────────────────────────────── */
let toastT
function toast (msg, ok) {
  const t = $('#toast')
  t.innerHTML = (ok ? '<span class="dot"></span>' : '') + esc(msg)
  t.hidden = false
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true }, 3200)
}

const VIEWS = ['bugun', 'dolap', 'ekle', 'ayarlar']
const isPhoneDevice = () => store.mode === 'server' && matchMedia('(max-width:640px) and (pointer:coarse)').matches
let chosen = false // her açılışta önce profil seçilir
function route () {
  let v = location.hash.slice(1)
  if (!v) v = isPhoneDevice() ? 'telefon' : 'bugun'
  if (!['telefon', 'profil'].includes(v) && !VIEWS.includes(v)) v = 'bugun'
  if (v !== 'profil' && (!chosen || !me())) { state.after = v; v = 'profil' }
  const pick = v === 'profil'
  $('#picker').hidden = !pick
  if (pick) { $('#phone').hidden = $('#tablet').hidden = true; renderPicker(); return }
  renderWho()
  const phone = v === 'telefon'
  $('#phone').hidden = !phone; $('#tablet').hidden = phone
  document.title = phone ? 'Askı · Giysi yükle' : 'Askı'
  if (!phone) {
    $$('.view').forEach(s => { s.hidden = s.dataset.view !== v })
    $$('[data-v]').forEach(a => a.setAttribute('aria-current', String(a.dataset.v === v)))
    if (v === 'dolap') renderGrid()
    if (v === 'ekle') renderAdd()
    if (v === 'ayarlar') { renderSettings(); renderProfileList() }
    if (v === 'bugun') { renderWeather(); renderOutfit() }
  } else renderPhoneControls()
  requestAnimationFrame(() => $$('.seg').forEach(s => s._kloro && s._kloro.place()))
  scrollTo(0, 0)
}

function renderPicker () {
  const counts = {}; store.items.forEach(i => { counts[i.profile] = (counts[i.profile] || 0) + 1 })
  const ed = $('#profiles').classList.contains('editing')
  $('#profiles').innerHTML = store.profiles.map(p => `<div class="pwrap"><button class="pcard glass press${p.id === state.pid ? ' last' : ''}" data-pid="${esc(p.id)}"${ed ? ' tabindex="-1"' : ''}>
    ${avatar(p, 'big')}<span>${esc(p.name)}</span><span class="num">${counts[p.id] || 0} giysi</span></button>
    <button class="pdel press" data-del-pid="${esc(p.id)}" aria-label="${esc(p.name)} profilini sil"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg><span>Sil</span></button></div>`).join('') +
    (ed ? '' : `<button class="pcard add press" data-add-profile><span class="plus"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span><span>Profil ekle</span><span class="num">&nbsp;</span></button>`)
  $('#pickerNote').textContent = store.mode === 'local' ? 'Örnek modasın: profiller ve giysiler örnek.' : 'Her profilin kendi dolabı ve kendi kombinleri var.'
  $('#editProfiles').hidden = !store.profiles.length
}

function choose (pid) {
  state.pid = pid; ls.set('profile', pid); chosen = true
  state.reroll = 0; state.filter = 'all'
  const next = state.after && state.after !== 'profil' ? state.after : (isPhoneDevice() ? 'telefon' : 'bugun')
  state.after = null
  if (location.hash === '#' + next) route(); else location.hash = next
}

function renderWho () {
  const p = me(); if (!p) return
  $('#whoRail').innerHTML = `${avatar(p)}<span>${esc(p.name)}</span><small>Değiştir</small>`
  $('#whoDock').innerHTML = `${avatar(p)}${esc(p.name)}`
  $('#whoPhone').innerHTML = `${avatar(p)}${esc(p.name)}`
  $('#greet').dataset.name = p.name
  renderHeader()
}

function renderProfileList () {
  const counts = {}; store.items.forEach(i => { counts[i.profile] = (counts[i.profile] || 0) + 1 })
  $('#plist').innerHTML = store.profiles.map(p => `<div class="prow">${avatar(p)}<b>${esc(p.name)}</b><span class="num">${counts[p.id] || 0} giysi</span>
    <button class="btn btn-glass btn-danger press" data-del-pid="${esc(p.id)}">Sil</button></div>`).join('')
}

// İki adımlı silme: ilk dokunuş sorar, ikincisi siler (giysileriyle birlikte)
async function delProfile (b) {
  const label = b.querySelector('span') || b
  if (b.dataset.sure !== '1') {
    b.dataset.sure = '1'; b.classList.add('sure'); label.textContent = 'Giysileriyle silinsin mi?'
    setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.classList.remove('sure'); label.textContent = 'Sil' } }, 4000)
    return
  }
  const p = store.profiles.find(x => x.id === b.dataset.delPid)
  try { await store.removeProfile(b.dataset.delPid); toast(`${p ? p.name : 'Profil'} silindi`) } catch (err) { toast(err.message) }
}

function openNewProfile () {
  const f = $('#newForm'); f.reset()
  f.dataset.color = PCOLORS[store.profiles.length % PCOLORS.length]
  const paint = () => {
    $('#newColors').innerHTML = PCOLORS.map(c => `<button type="button" role="radio" style="--c:${c}" data-c="${c}" aria-checked="${c === f.dataset.color}" aria-label="Renk ${c}"></button>`).join('')
    $('#newAv').style.setProperty('--c', f.dataset.color)
    $('#newAv').textContent = initial($('#newName').value)
  }
  f._paint = paint; paint()
  $('#newBg').hidden = false
  setTimeout(() => $('#newName').focus(), 50)
}

async function refreshWeather () {
  state.fx = await getForecast()
  renderHeader()
  if (!$('[data-view="bugun"]').hidden) { renderWeather(); renderOutfit() }
}

function bind () {
  addEventListener('hashchange', route)

  // Bugün
  $('#daySeg').addEventListener('kloro:change', e => { state.day = +e.detail.value; state.reroll = 0; renderWeather(); renderOutfit() })
  $('#again').addEventListener('click', () => { state.reroll++; renderOutfit() })
  $('#wear').addEventListener('click', () => {
    if (!state.outfit || !state.outfit.items.length) return
    const d = localDate(state.day)
    const hist = ls.get(histKey(), []).filter(h => h.d !== d)
    hist.push({ d, ids: state.outfit.items.map(i => i.id) })
    ls.set(histKey(), hist.slice(-14))
    toast(state.day ? 'Yarın için kaydedildi. İyi günler!' : 'Harika seçim. İyi günler!', true)
  })

  // Dolap
  $('#filters').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; state.filter = b.dataset.f; state.shown = LITE ? 36 : 96; renderGrid() })
  $('#grid').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) openSheet(b.dataset.id) })
  $('#more').addEventListener('click', () => { state.shown += LITE ? 36 : 96; renderGrid() })
  $('#sheetClose').addEventListener('click', closeSheet)
  $('#sheetBg').addEventListener('click', e => { if (e.target === e.currentTarget) closeSheet() })
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheetBg').hidden) closeSheet() })
  $('#sheetDel').addEventListener('click', async () => {
    const id = $('#sheetBg').dataset.id
    try { await store.remove(id); closeSheet(); toast('Dolaptan çıkarıldı') } catch (err) { toast(err.message) }
  })

  // Ayarlar
  let searchT
  $('#cityInput').addEventListener('input', e => { clearTimeout(searchT); searchT = setTimeout(() => searchCity(e.target.value), 350) })
  $('#cityForm').addEventListener('submit', e => { e.preventDefault(); searchCity($('#cityInput').value) })
  $('#cityResults').addEventListener('click', e => {
    const b = e.target.closest('[data-lat]'); if (!b) return
    ls.set('city', { name: b.dataset.name, lat: +b.dataset.lat, lon: +b.dataset.lon })
    $('#cityResults').innerHTML = ''; $('#cityInput').value = ''
    toast(b.dataset.name + ' seçildi', true); refreshWeather()
  })
  $('#locate').addEventListener('click', () => {
    if (!navigator.geolocation) return toast('Bu cihaz konum vermiyor, şehri yazarak seç')
    navigator.geolocation.getCurrentPosition(p => {
      ls.set('city', { name: 'Bulunduğun yer', lat: p.coords.latitude, lon: p.coords.longitude })
      toast('Konum alındı', true); refreshWeather()
    }, () => toast('Konum izni alınamadı, şehri yazarak seç'), { timeout: 10000 })
  })
  $('#perfSeg').addEventListener('kloro:change', e => { ls.set('perf', e.detail.value); location.reload() })
  const sim = () => ls.get('sim', { t: 15, rain: false, wind: false, sun: false })
  const simSet = patch => { ls.set('sim', { ...sim(), ...patch }); state.reroll = 0 }
  $('#simOn').addEventListener('change', e => { ls.set('simOn', e.target.checked); toast(e.target.checked ? 'Deneme havası açık. Bugün ekranına bak.' : 'Gerçek hava kullanılıyor', true) })
  $('#simT').addEventListener('input', e => { $('#simTv').textContent = e.target.value + '°'; simSet({ t: +e.target.value }) })
  for (const [id, k] of [['#simRain', 'rain'], ['#simWind', 'wind'], ['#simSun', 'sun']]) {
    $(id).addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); simSet({ [k]: on }) })
  }
  $('#clearHist').addEventListener('click', () => { ls.set(histKey(), []); toast('Geçmiş temizlendi', true) })

  // Profiller
  $('#profiles').addEventListener('click', e => {
    if (e.target.closest('[data-del-pid]')) return delProfile(e.target.closest('[data-del-pid]'))
    const b = e.target.closest('[data-pid]')
    if (b && !$('#profiles').classList.contains('editing')) choose(b.dataset.pid)
  })
  $('#editProfiles').addEventListener('click', e => {
    const on = $('#profiles').classList.toggle('editing')
    e.currentTarget.setAttribute('aria-pressed', on)
    e.currentTarget.lastChild.textContent = on ? 'Bitti' : 'Profilleri düzenle'
    renderPicker()
  })
  document.addEventListener('click', e => { if (e.target.closest('[data-add-profile]')) openNewProfile() })
  $('#newName').addEventListener('input', () => $('#newForm')._paint())
  $('#newColors').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; $('#newForm').dataset.color = b.dataset.c; $('#newForm')._paint() })
  $('#newCancel').addEventListener('click', () => { $('#newBg').hidden = true })
  $('#newBg').addEventListener('click', e => { if (e.target === e.currentTarget) $('#newBg').hidden = true })
  addEventListener('keydown', e => { if (e.key === 'Escape') $('#newBg').hidden = true })
  $('#newForm').addEventListener('submit', async e => {
    e.preventDefault()
    const name = $('#newName').value.trim(); if (!name) return
    try {
      const p = await store.addProfile(name, $('#newForm').dataset.color)
      $('#newBg').hidden = true
      toast(`${p.name} eklendi`, true)
      if (!$('#picker').hidden) choose(p.id); else renderProfileList()
    } catch (err) { toast(err.message) }
  })
  $('#plist').addEventListener('click', e => { const b = e.target.closest('[data-del-pid]'); if (b) delProfile(b) })

  // Telefon
  $('#cats').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; form.cat = b.dataset.cat; form.touched.cat = true; renderPhoneControls() })
  $('#thick').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; form.warmth = +b.dataset.w; form.touched.warmth = true; renderPhoneControls(); navigator.vibrate && navigator.vibrate(8) })
  $('#thick').addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return
    e.preventDefault(); form.touched.warmth = true; form.warmth = Math.min(5, Math.max(1, form.warmth + d)); renderPhoneControls(); $(`#thick [data-w="${form.warmth}"]`).focus()
  })
  $('#tagChips').addEventListener('click', e => {
    const b = e.target.closest('[data-tag]'); if (!b) return
    const on = !form.tags.has(b.dataset.tag); on ? form.tags.add(b.dataset.tag) : form.tags.delete(b.dataset.tag)
    b.setAttribute('aria-pressed', on); form.touched.tags = true
  })
  // Tabletin kendi kamerası da aynı formu kullanır: seçince forma geçilir
  const picked = e => { if ($('#phone').hidden) location.hash = 'telefon'; onPick(e.target.files[0]) }
  $('#camIn').addEventListener('change', picked)
  $('#galIn').addEventListener('change', picked)
  // Fotoğraf seçilince modeli arka planda ısıt (ilk kez ~7 MB iner, sonra önbellekten)
  $('#camIn').addEventListener('click', () => Classifier.load().catch(() => {}))
  $('#galIn').addEventListener('click', () => Classifier.load().catch(() => {}))
  $('#upForm').addEventListener('submit', onUpload)

  // Canlı güncelleme: telefondan gelen giysi anında ekrana düşer
  store.subs.add(ev => {
    if (ev.type === 'profile') {
      if (ev.removed === state.pid || !me()) { chosen = false; route(); return }
      if (!$('#picker').hidden) renderPicker()
      if (!$('[data-view="ayarlar"]').hidden) renderProfileList()
      renderWho(); return
    }
    if (!$('#picker').hidden) { renderPicker(); return }
    if (!$('[data-view="ayarlar"]').hidden && !$('#tablet').hidden) renderProfileList()
    if (ev.type === 'added' && ev.item && ev.item.profile !== state.pid) {
      const p = store.profiles.find(x => x.id === ev.item.profile)
      if (!$('#tablet').hidden && p) toast(`${p.name} dolabına yeni giysi ekledi`, true)
      return
    }
    if (!$('#tablet').hidden) {
      if (ev.type === 'added' && ev.item) toast(`Yeni giysi geldi: ${ev.item.name || CATS[ev.item.cat].label}`, true)
      if (!$('[data-view="dolap"]').hidden) renderGrid(ev.item && ev.item.id)
      else renderFilters()
      if (!$('[data-view="bugun"]').hidden) renderOutfit()
    }
  })
}

async function searchCity (q) {
  q = q.trim()
  if (q.length < 2) { $('#cityResults').innerHTML = ''; return }
  try {
    const j = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=tr`)).json()
    $('#cityResults').innerHTML = (j.results || []).map(r => `<button data-name="${esc(r.name)}" data-lat="${r.latitude}" data-lon="${r.longitude}">${esc(r.name)}<span class="muted small"> · ${esc([r.admin1, r.country].filter(Boolean).join(', '))}</span></button>`).join('') || '<p class="muted small">Sonuç yok</p>'
  } catch {
    $('#cityResults').innerHTML = '<p class="muted small">Şehir aranamadı. İnternet bağlantısını kontrol et.</p>'
  }
}

async function start () {
  bind()
  renderHeader()
  await store.init()
  state.fx = await getForecast()
  route()
  // Duvar ekranı gibi açık kalabilir: hava 30 dakikada bir, gün değişince kombin yenilenir
  let lastDay = dayNum()
  setInterval(() => {
    if (dayNum() !== lastDay) { lastDay = dayNum(); state.reroll = 0 }
    refreshWeather()
  }, 30 * 60e3)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshWeather() })
}
start()
}
