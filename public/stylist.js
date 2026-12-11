/* Askı stilisti — cihaz üstünde çalışan kombin zekâsı.
   İnternet, bulut ya da ağır model gerekmez: 2 GB RAM'li tablette bile milisaniyeler sürer.
   Girdi: giysiler (tür, kalınlık 1–5, renk, etiketler) + hava (hissedilen sıcaklık, yağış, rüzgâr, UV).
   Çıktı: kombin, hava uyumu yüzdesi ve stilist notu. */
(function () {
  const LAYERS = ['dis', 'ust', 'alt', 'elbise', 'ayakkabi', 'aksesuar', 'corap', 'basortu']

  // Hissedilen gün sıcaklığından her katman için ideal kalınlık (1–5, 0 = gerek yok)
  function targets (w) {
    const e = w.effective
    const pick = rows => { for (const [lim, v] of rows) if (e >= lim) return v; return rows[rows.length - 1][1] }
    return {
      ust: pick([[25, 1], [19, 2], [12, 3], [5, 3], [-99, 4]]),
      alt: pick([[26, 1], [17, 2], [8, 3], [-99, 4]]),
      elbise: pick([[24, 1], [18, 2], [-99, 3]]),
      dis: pick([[23, 0], [17, 2], [11, 3], [4, 4], [-99, 5]]),
      ayakkabi: pick([[24, 1], [15, 2], [6, 3], [-99, 4]]),
      aksesuar: pick([[24, 1], [9, 0], [-99, 4]]),
      corap: pick([[24, 1], [15, 2], [6, 3], [-99, 4]]),
      basortu: pick([[24, 1], [16, 2], [8, 3], [-99, 4]])
    }
  }

  // Günün "etkili" sıcaklığı: sabah ve akşamı da hesaba katar, rüzgâr ve yağmur serinletir
  function effective (w) {
    let e = w.feelsMin * 0.4 + w.feelsMax * 0.6
    if (w.wind >= 30) e -= 3; else if (w.wind >= 20) e -= 1.5
    if (w.rain >= 60) e -= 1.5
    return Math.round(e * 10) / 10
  }

  function hsl (hex) {
    const n = parseInt(hex.slice(1), 16)
    const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
    if (!d) return { h: 0, s: 0, l }
    const s = d / (1 - Math.abs(2 * l - 1))
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
    return { h: (h * 60 + 360) % 360, s, l }
  }
  // Siyah, beyaz, gri, lacivert ve toprak tonları (bej, kahve, haki) her şeyle gider
  const neutral = c => {
    const chroma = c.s * (1 - Math.abs(2 * c.l - 1))
    return chroma < 0.18 || c.l < 0.14 || c.l > 0.9 || (c.h >= 15 && c.h <= 55 && chroma < 0.32)
  }

  function pairScore (a, b) {
    const x = hsl(a), y = hsl(b)
    if (neutral(x) || neutral(y)) return 0.6
    const dh = Math.min(Math.abs(x.h - y.h), 360 - Math.abs(x.h - y.h))
    if (dh < 30) return 0.8 // aynı aile
    if (dh > 150) return 0.6 // tamamlayıcı
    if (dh > 100) return -0.2
    return -0.7 // çatışan iki canlı renk
  }

  function harmony (items) {
    let s = 0, n = 0
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) { s += pairScore(items[i].color, items[j].color); n++ }
    const loud = items.filter(it => !neutral(hsl(it.color))).length
    return (n ? s / n : 0.5) - (loud > 2 ? 0.5 : 0)
  }

  function rng (seed) {
    let a = seed >>> 0
    return () => { a += 0x6d2b79f5; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  }

  function itemScore (it, target, w, recent, rnd) {
    let s = target ? -Math.abs(it.warmth - target) * 1.4 : -it.warmth * 0.3
    const tags = it.tags || []
    if (w.rain >= 50 && tags.includes('su')) s += 1.6
    if (w.rain >= 50 && it.cat === 'ayakkabi' && it.warmth <= 1) s -= 1 // yağmurda sandalet olmaz
    if (w.rain >= 60 && it.cat === 'ayakkabi' && !tags.includes('su')) s -= 0.6
    if (recent.has(it.id)) s -= 1.2 // dün giydin, bugün başka şey
    return s + rnd() * 0.9
  }

  function best (list, target, w, recent, rnd, k = 3) {
    return list.map(it => ({ it, s: itemScore(it, target, w, recent, rnd) })).sort((a, b) => b.s - a.s).slice(0, k)
  }

  function suggest (clothes, weather, opts = {}) {
    const w = { ...weather }
    w.effective = effective(w)
    const t = targets(w)
    const rnd = rng(opts.seed || 1)
    const recent = new Set(opts.recent || [])
    const by = {}
    for (const c of LAYERS) by[c] = clothes.filter(x => x.cat === c)

    const top = best(by.ust, t.ust, w, recent, rnd)
    const bot = best(by.alt, t.alt, w, recent, rnd)
    const dress = w.effective >= 16 ? best(by.elbise, t.elbise, w, recent, rnd, 2) : []
    const outer = t.dis || (w.rain >= 60) ? best(by.dis, t.dis || 2, w, recent, rnd, 2) : []
    const shoes = best(by.ayakkabi, t.ayakkabi, w, recent, rnd, 2)
    const acc = (t.aksesuar || w.rain >= 60 || w.uv >= 7)
      ? best(by.aksesuar, t.aksesuar || 1, w, recent, rnd, 2) : []

    // Gövde seçenekleri: üst + alt ya da elbise
    const bodies = []
    for (const a of top) for (const b of bot) bodies.push({ parts: [a, b] })
    for (const d of dress) bodies.push({ parts: [d] })
    if (!bodies.length && (top.length || bot.length)) bodies.push({ parts: [...top.slice(0, 1), ...bot.slice(0, 1)] })
    const opt = arr => arr.length ? [...arr, null] : [null]

    let win = null
    for (const body of bodies.length ? bodies : [{ parts: [] }]) {
      for (const o of t.dis ? (outer.length ? outer : [null]) : opt(outer)) {
        for (const sh of shoes.length ? shoes : [null]) {
          for (const ac of opt(acc)) {
            const parts = [...body.parts, o, sh, ac].filter(Boolean)
            if (!parts.length) continue
            let s = parts.reduce((n, p) => n + p.s, 0) / parts.length
            s += harmony(parts.map(p => p.it)) * 1.2
            if (t.dis && !o) s -= 2.5
            if (!t.dis && o && w.rain < 60 && o.it.warmth > 2) s -= 1.5
            if (w.rain >= 60 && !parts.some(p => (p.it.tags || []).includes('su'))) s -= 0.8
            if (ac && ((w.uv >= 7 && w.effective >= 20) || w.effective < 9)) s += 0.8 // güneşte şapka, soğukta atkı/bere
            if (!win || s > win.s) win = { s, parts: { body, o, sh, ac } }
          }
        }
      }
    }
    if (!win) return { items: [], fit: 0, note: 'Dolabın boş. Telefondan birkaç giysi yükle, hemen kombin hazırlayayım.', weather: w, targets: t }

    const items = []
    const put = (p, role) => p && items.push({ ...p.it, role })
    put(win.parts.o, 'dis')
    for (const p of win.parts.body.parts) put(p, p.it.cat)
    put(win.parts.sh, 'ayakkabi')
    put(win.parts.ac, 'aksesuar')

    // Çorap: kapalı ayakkabıyla, havaya göre kalınlığı ve ayakkabı/alt rengiyle uyumu
    const matchScore = (it, target) => itemScore(it, target, w, recent, rnd) + items.reduce((n, o) => n + pairScore(it.color, o.color), 0) / Math.max(items.length, 1) * 1.2
    const shoe = items.find(i => i.role === 'ayakkabi')
    if (by.corap.length && (!shoe || shoe.warmth >= 2)) {
      const c = by.corap.map(it => ({ it, s: matchScore(it, t.corap) })).sort((a, b) => b.s - a.s)[0]
      items.splice(items.indexOf(shoe) + 1 || items.length, 0, { ...c.it, role: 'corap' })
    }
    // Başörtü: dolapta varsa her kombine; havaya göre ince/kalın, renkleri kombinle uyumlu
    if (by.basortu.length) {
      const b = by.basortu.map(it => ({ it, s: matchScore(it, t.basortu) })).sort((a, b) => b.s - a.s)[0]
      items.unshift({ ...b.it, role: 'basortu' })
    }

    // Hava uyumu: kalınlıklar hedefe ne kadar yakın
    let miss = 0, n = 0
    for (const it of items) { const tg = t[it.cat] || 1; miss += Math.abs(it.warmth - tg); n++ }
    if (t.dis && !win.parts.o) miss += 3
    let fit = Math.round(Math.max(35, Math.min(99, 100 - (miss / Math.max(n, 1)) * 22 + harmony(items) * 6)))

    return { items, fit, note: explain(w, t, items, by), weather: w, targets: t }
  }

  const KAL = ['', 'çok ince', 'ince', 'orta kalınlıkta', 'kalın', 'çok kalın']
  const ROLE = { dis: 'dış katman', ust: 'üst', alt: 'alt', elbise: 'elbise', ayakkabi: 'ayakkabı', aksesuar: 'aksesuar', corap: 'çorap', basortu: 'başörtü' }

  function explain (w, t, items, by) {
    const s = []
    const e = Math.round(w.effective)
    if (e >= 25) s.push(`Bugün sıcak, gün boyu ${e}° gibi hissedilecek. Hafif ve nefes alan parçalar seçtim.`)
    else if (e >= 17) s.push(`Ilık bir gün, ortalama ${e}° hissi var. İnce katmanlar yeterli.`)
    else if (e >= 10) s.push(`Serin bir gün, ${e}° civarı hissedilecek. Katmanlı giyinmek en iyisi.`)
    else s.push(`Soğuk bir gün, ${e}° hissi var. Sıcak tutan kalın parçaları öne aldım.`)

    if (w.feelsMax - w.feelsMin >= 8) s.push(`Sabah ${Math.round(w.feelsMin)}°, öğlen ${Math.round(w.feelsMax)}°: gün içinde çıkarabileceğin bir katman ekledim.`)
    if (w.rain >= 60) {
      const dry = items.find(i => (i.tags || []).includes('su'))
      s.push(dry ? `Yağmur ihtimali %${w.rain}, bu yüzden ${dry.name || 'su geçirmez parçanı'} seçtim.` : `Yağmur ihtimali %${w.rain}. Dolabında su geçirmez parça yok, şemsiyeni unutma.`)
    }
    if (w.wind >= 25) s.push(`Rüzgâr ${Math.round(w.wind)} km/sa esiyor, olduğundan serin hissettirecek.`)
    if (w.uv >= 7 && e >= 20) s.push(`UV indeksi ${w.uv}: şapka ve güneş kremi iyi olur.`)
    const bas = items.find(i => i.role === 'basortu')
    if (bas) s.push(`Başörtünü havaya göre ${bas.warmth <= 2 ? 'ince ve serin tutan' : 'kalın ve sıcak tutan'} kumaştan, kombinin renklerine uyacak şekilde seçtim.`)
    const sock = items.find(i => i.role === 'corap')
    if (sock && sock.warmth >= 3 && e < 10) s.push('Ayakların üşümesin diye kalın çorap ekledim.')
    if (t.dis && !items.some(i => i.role === 'dis')) s.push(`Bu hava için ${KAL[t.dis]} bir dış katman lazım ama dolabında yok. Bir tane yüklersen kombini tamamlarım.`)
    const missing = ['ust', 'alt', 'ayakkabi'].filter(c => !by[c].length && !(c !== 'ayakkabi' && by.elbise.length))
    if (missing.length) s.push(`Daha iyi kombinler için dolaba ${missing.map(c => ROLE[c]).join(', ')} ekle.`)
    return s.join(' ')
  }

  window.Stylist = { suggest, effective, targets, hsl }
})()
