/* Askı giysi tanıma — fotoğraftan giysinin ne olduğunu bulur.
   MobileNet v1 0.50 (ImageNet), cihaz üstünde TensorFlow.js ile çalışır: internete fotoğraf gitmez.
   Model ~5 MB, ilk fotoğrafta bir kez yüklenir; 2 GB RAM'li tablette de çalışacak kadar küçüktür.
   ImageNet sınıflarını uygulamanın türlerine çevirir, her türün olasılıklarını toplar. */
(function () {
  // ImageNet sınıfı → [tür, Türkçe ad, önerilen kalınlık, etiketler]
  const MAP = {
    610: ['ust', 'Tişört', 1], 841: ['ust', 'Sweatshirt', 3, ['spor']], 474: ['ust', 'Hırka', 3], 697: ['ust', 'Pijama üstü', 2],
    608: ['alt', 'Kot pantolon', 3], 655: ['alt', 'Mini etek', 1], 689: ['alt', 'Etek', 2], 601: ['alt', 'Kabarık etek', 2], 842: ['alt', 'Şort', 1, ['spor']],
    578: ['elbise', 'Elbise', 1], 399: ['elbise', 'Ferace', 2], 614: ['elbise', 'Kimono', 2],
    869: ['dis', 'Trençkot', 3, ['su']], 568: ['dis', 'Kürk mont', 5], 617: ['dis', 'Uzun ceket', 2], 735: ['dis', 'Panço', 2],
    501: ['dis', 'Pelerin', 3], 834: ['dis', 'Takım ceket', 2, ['resmi']],
    770: ['ayakkabi', 'Spor ayakkabı', 2, ['spor']], 514: ['ayakkabi', 'Bot', 4], 630: ['ayakkabi', 'Makosen', 2], 774: ['ayakkabi', 'Sandalet', 1], 502: ['ayakkabi', 'Terlik', 1],
    806: ['corap', 'Çorap', 2], 496: ['corap', 'Kalın çorap', 4],
    824: ['basortu', 'Şal', 2],
    515: ['aksesuar', 'Şapka', 1], 808: ['aksesuar', 'Hasır şapka', 1], 452: ['aksesuar', 'Bere', 4], 658: ['aksesuar', 'Eldiven', 4], 796: ['aksesuar', 'Kar maskesi', 4],
    457: ['aksesuar', 'Papyon', 1, ['resmi']], 906: ['aksesuar', 'Kravat', 1, ['resmi']], 451: ['aksesuar', 'Kravat', 1, ['resmi']],
    836: ['aksesuar', 'Güneş gözlüğü', 1], 837: ['aksesuar', 'Güneş gözlüğü', 1], 748: ['aksesuar', 'Çanta', 1], 414: ['aksesuar', 'Sırt çantası', 1],
    893: ['aksesuar', 'Cüzdan', 1], 879: ['aksesuar', 'Şemsiye', 1, ['su']]
  }
  const WOOL = 911 // yün dokusu: kalınlığı bir kademe artır

  let ready = null
  function load () {
    if (ready) return ready
    ready = new Promise((res, rej) => {
      if (window.tf) return res()
      const s = document.createElement('script'); s.src = 'vendor/tf.min.js'
      s.onload = res; s.onerror = () => rej(new Error('tf'))
      document.head.append(s)
    }).then(async () => {
      try { await tf.setBackend('webgl') } catch { await tf.setBackend('cpu') }
      tf.env().set('WEBGL_DELETE_TEXTURE_THRESHOLD', 0) // GPU belleğini hemen geri ver
      let model
      try { model = await tf.loadLayersModel('vendor/mobilenet/model.json') } catch {
        // Önizleme sunucusu .bin sunmazsa: ağırlıklar tek JSON içinde base64 olarak
        const j = await (await fetch('vendor/mobilenet/packed.json')).json()
        const bin = atob(j.weightData), bytes = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
        model = await tf.loadLayersModel(tf.io.fromMemory({ modelTopology: j.modelTopology, weightSpecs: j.weightSpecs, weightData: bytes.buffer }))
      }
      tf.tidy(() => model.predict(tf.zeros([1, 224, 224, 3]))) // ısınma
      return model
    })
    ready.catch(() => { ready = null })
    return ready
  }

  // source: canvas ya da img. hasHeadscarf: profilde başörtü var mı (şal/başörtü ayrımı için)
  async function classify (source, { hasHeadscarf = false } = {}) {
    const model = await load()
    const S = 224, c = document.createElement('canvas'); c.width = c.height = S
    const w = source.width, h = source.height, side = Math.min(w, h)
    c.getContext('2d').drawImage(source, (w - side) / 2, (h - side) / 2, side, side, 0, 0, S, S)
    const probs = await tf.tidy(() => model.predict(tf.browser.fromPixels(c).toFloat().div(127.5).sub(1).expandDims())).data()
    c.width = c.height = 0

    const byCat = {}; let best = null
    for (const [i, m] of Object.entries(MAP)) {
      const p = probs[i]
      byCat[m[0]] = (byCat[m[0]] || 0) + p
      if (!best || p > best.p) best = { p, m }
    }
    let cat = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a])[0]
    const total = Object.values(byCat).reduce((a, b) => a + b, 0)
    let [, label, warmth, tags = []] = best.m
    if (best.m[0] !== cat) { const alt = Object.entries(MAP).filter(([, m]) => m[0] === cat).sort((a, b) => probs[b[0]] - probs[a[0]])[0][1]; [, label, warmth, tags = []] = alt }
    // Düz serilmiş başörtü ile atkı/şal aynı görünür: profilde başörtü varsa başörtü say
    if (cat === 'basortu') { if (hasHeadscarf) label = 'Başörtü'; else { cat = 'aksesuar'; label = 'Atkı' } }
    if (probs[WOOL] > 0.15) warmth = Math.min(5, warmth + 1)
    return { cat, label, warmth, tags, conf: byCat[cat], total }
  }

  window.Classifier = { load, classify }
})()
