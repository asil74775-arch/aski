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
const PDB = path.join(DATA, 'profiles.json')
const MAX_BODY = 3 * 1024 * 1024 // telefon fotoğrafı küçültüp gönderir; 3 MB fazlasıyla yeter

fs.mkdirSync(PHOTOS, { recursive: true })
let clothes = []
try { clothes = JSON.parse(fs.readFileSync(DB, 'utf8')) } catch { clothes = [] }
let profiles = []
try { profiles = JSON.parse(fs.readFileSync(PDB, 'utf8')) } catch { profiles = [] }
// Profilsiz eski giysiler ilk profile geçer
if (clothes.some(c => !c.profile)) {
  if (!profiles.length) profiles.push({ id: 'p' + crypto.randomBytes(4).toString('hex'), name: 'Ben', color: '#16a34a' })
  clothes.forEach(c => { c.profile = c.profile || profiles[0].id })
}

function write (file, data) {
  const tmp = file + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1))
  fs.renameSync(tmp, file)
}
const save = () => write(DB, clothes)
const saveProfiles = () => write(PDB, profiles)
save(); saveProfiles()
const PCOLORS = ['#16a34a', '#0e7490', '#84cc16', '#d97706', '#7c3aed', '#64748b']

const CATS = ['ust', 'alt', 'elbise', 'dis', 'ayakkabi', 'corap', 'basortu', 'aksesuar']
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

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.bin': 'application/octet-stream' }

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

  if (p === '/api/profiles' && req.method === 'GET') return send(res, 200, profiles)

  if (p === '/api/profiles' && req.method === 'POST') {
    let body
    try { body = JSON.parse(await readBody(req)) } catch { return send(res, 400, { error: 'Geçersiz istek' }) }
    const name = clean(body.name, 24)
    if (!name) return send(res, 400, { error: 'İsim gerekli' })
    if (profiles.length >= 12) return send(res, 400, { error: 'En fazla 12 profil olabilir' })
    const prof = { id: 'p' + crypto.randomBytes(4).toString('hex'), name, color: PCOLORS.includes(body.color) ? body.color : PCOLORS[profiles.length % PCOLORS.length] }
    profiles.push(prof); saveProfiles()
    broadcast('profile', { profiles })
    return send(res, 201, prof)
  }

  const pdel = /^\/api\/profiles\/(p[0-9a-f]{8})$/.exec(p)
  if (pdel && req.method === 'DELETE') {
    if (!profiles.some(x => x.id === pdel[1])) return send(res, 404, { error: 'Bulunamadı' })
    profiles = profiles.filter(x => x.id !== pdel[1])
    for (const c of clothes.filter(c => c.profile === pdel[1])) fs.rm(path.join(DATA, c.photo), () => {})
    clothes = clothes.filter(c => c.profile !== pdel[1])
    save(); saveProfiles()
    broadcast('profile', { profiles, removed: pdel[1] })
    return send(res, 200, { ok: true })
  }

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
    if (!profiles.some(x => x.id === body.profile)) return send(res, 400, { error: 'Önce bir profil seç' })
    const cat = CATS.includes(body.cat) ? body.cat : 'ust'
    const warmth = Math.min(5, Math.max(1, Math.round(Number(body.warmth) || 3)))
    const id = crypto.randomBytes(6).toString('hex')
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1]
    fs.writeFileSync(path.join(PHOTOS, `${id}.${ext}`), Buffer.from(m[2], 'base64'))
    const item = {
      id,
      profile: body.profile,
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
    const vendor = file.startsWith(path.join(PUB, 'vendor'))
    res.writeHead(200, {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      // Fotoğraflar değişmez: tablet bir kez indirir, sonra önbellekten okur (az RAM, az ağ)
      // Yapay zekâ modeli (~7 MB) bir kez iner, sonra tarayıcı önbelleğinden açılır
      'Cache-Control': photo ? 'public, max-age=31536000, immutable' : vendor ? 'public, max-age=2592000' : 'no-cache'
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
