// Askı — evdeki ağda çalışan küçük sunucu.
// Bağımlılık yok: yalnızca Node.js (18+). Tablette Termux ile ya da evdeki bir bilgisayarda çalışır.
//   node server.js            → http://localhost:8080
//   PORT=9000 node server.js
// Telefon aynı Wi-Fi'dan  http://<ip>:8080/#telefon  adresini açar, giysiyi yükler;
// tablet canlı bağlantı (SSE) ile anında görür.

const http = require('http')
const fs = require('fs')
const path = require('path')
const os = require('os')
const crypto = require('crypto')

const PORT = Number(process.env.PORT) || 8080
const PUB = path.join(__dirname, 'public')
const DATA = path.join(__dirname, 'data')
const PHOTOS = path.join(DATA, 'photos')
const DB = path.join(DATA, 'clothes.json')
const MAX_BODY = 3 * 1024 * 1024 // telefon fotoğrafı küçültüp gönderir; 3 MB fazlasıyla yeter

fs.mkdirSync(PHOTOS, { recursive: true })
let clothes = []
try { clothes = JSON.parse(fs.readFileSync(DB, 'utf8')) } catch { clothes = [] }

function save () {
  const tmp = DB + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(clothes, null, 1))
  fs.renameSync(tmp, DB)
}

const CATS = ['ust', 'alt', 'elbise', 'dis', 'ayakkabi', 'aksesuar']
const TAGS = ['su', 'resmi', 'spor']

// Canlı bağlantılar (tabletler)
const listeners = new Set()
function broadcast (type, payload) {
  const msg = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`
  for (const res of listeners) res.write(msg)
}
setInterval(() => { for (const res of listeners) res.write(': ping\n\n') }, 25000)

function lanUrls () {
  const out = []
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(`http://${a.address}:${PORT}/`)
  }
  return out
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png' }

function send (res, code, body, type = 'application/json') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  res.end(typeof body === 'string' ? body : JSON.stringify(body))
}

function readBody (req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = []
    req.on('data', c => {
      size += c.length
      if (size > MAX_BODY) { reject(new Error('too-big')); req.destroy() } else chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function clean (s, n) { return String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n) }

async function api (req, res, url) {
  const p = url.pathname

  if (p === '/api/info' && req.method === 'GET') return send(res, 200, { app: 'aski', urls: lanUrls(), count: clothes.length })

  if (p === '/api/clothes' && req.method === 'GET') return send(res, 200, clothes)

  if (p === '/api/events' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' })
    res.write('retry: 3000\n\n')
    listeners.add(res)
    req.on('close', () => listeners.delete(res))
    return
  }

  if (p === '/api/clothes' && req.method === 'POST') {
    let body
    try { body = JSON.parse(await readBody(req)) } catch (e) { return send(res, e.message === 'too-big' ? 413 : 400, { error: 'Geçersiz istek' }) }
    const m = /^data:image\/(jpeg|webp|png);base64,([A-Za-z0-9+/=]+)$/.exec(body.photo || '')
    if (!m) return send(res, 400, { error: 'Fotoğraf eksik' })
    const cat = CATS.includes(body.cat) ? body.cat : 'ust'
    const warmth = Math.min(5, Math.max(1, Math.round(Number(body.warmth) || 3)))
    const id = crypto.randomBytes(6).toString('hex')
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1]
    fs.writeFileSync(path.join(PHOTOS, `${id}.${ext}`), Buffer.from(m[2], 'base64'))
    const item = {
      id,
      name: clean(body.name, 40),
      cat,
      warmth,
      color: /^#[0-9a-f]{6}$/i.test(body.color) ? body.color : '#888888',
      tags: Array.isArray(body.tags) ? body.tags.filter(t => TAGS.includes(t)) : [],
      photo: `photos/${id}.${ext}`,
      added: Date.now()
    }
    clothes.unshift(item); save()
    broadcast('added', item)
    return send(res, 201, item)
  }

  const del = /^\/api\/clothes\/([0-9a-f]{12})$/.exec(p)
  if (del && req.method === 'DELETE') {
    const i = clothes.findIndex(c => c.id === del[1])
    if (i < 0) return send(res, 404, { error: 'Bulunamadı' })
    const [item] = clothes.splice(i, 1); save()
    fs.rm(path.join(DATA, item.photo), () => {})
    broadcast('removed', { id: item.id })
    return send(res, 200, { ok: true })
  }

  send(res, 404, { error: 'Yok' })
}

function serveFile (res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'Bulunamadı', 'text/plain; charset=utf-8')
    const ext = path.extname(file)
    const photo = file.startsWith(PHOTOS)
    res.writeHead(200, {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      // Fotoğraflar değişmez: tablet bir kez indirir, sonra önbellekten okur (az RAM, az ağ)
      'Cache-Control': photo ? 'public, max-age=31536000, immutable' : 'no-cache'
    })
    fs.createReadStream(file).pipe(res)
  })
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  if (url.pathname.startsWith('/api/')) return api(req, res, url).catch(() => send(res, 500, { error: 'Sunucu hatası' }))
  const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)
  const base = rel.startsWith('/photos/') ? DATA : PUB
  const file = path.normalize(path.join(base, rel))
  if (!file.startsWith(base)) return send(res, 403, 'Yasak', 'text/plain')
  serveFile(res, file)
}).listen(PORT, () => {
  console.log(`\n  Askı çalışıyor\n  Tablet:  http://localhost:${PORT}/`)
  for (const u of lanUrls()) console.log(`  Telefon: ${u}#telefon`)
  console.log('')
})
