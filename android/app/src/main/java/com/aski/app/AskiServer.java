package com.aski.app;

import android.content.Context;
import android.content.res.AssetManager;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Tabletin içindeki küçük sunucu. server.js'in Java karşılığıdır:
 * web arayüzünü APK'nın içinden sunar, giysi ve profil API'sini çalıştırır,
 * telefondan gelen fotoğrafları saklar, tablete canlı haber (SSE) verir.
 * Ek kütüphane yok; az bellek kullanır.
 */
final class AskiServer {
    private static final int MAX_BODY = 3 * 1024 * 1024;
    private static final List<String> CATS = Arrays.asList("ust", "alt", "elbise", "dis", "ayakkabi", "corap", "basortu", "aksesuar");
    private static final List<String> TAGS = Arrays.asList("su", "resmi", "spor");
    private static final List<String> PCOLORS = Arrays.asList("#16a34a", "#0e7490", "#84cc16", "#d97706", "#7c3aed", "#64748b");
    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html; charset=utf-8"); TYPES.put("css", "text/css; charset=utf-8");
        TYPES.put("js", "text/javascript; charset=utf-8"); TYPES.put("json", "application/json");
        TYPES.put("svg", "image/svg+xml"); TYPES.put("webmanifest", "application/manifest+json");
        TYPES.put("jpg", "image/jpeg"); TYPES.put("png", "image/png"); TYPES.put("webp", "image/webp");
        TYPES.put("bin", "application/octet-stream");
    }

    private final AssetManager assets;
    private final File dataDir, photos, clothesFile, profilesFile;
    private final Object lock = new Object();
    private final List<OutputStream> listeners = new CopyOnWriteArrayList<>();
    private final ExecutorService pool = Executors.newCachedThreadPool();
    private final ScheduledExecutorService pinger = Executors.newSingleThreadScheduledExecutor();
    private final SecureRandom rnd = new SecureRandom();
    private JSONArray clothes, profiles;
    private ServerSocket server;
    int port;

    AskiServer(Context ctx) {
        assets = ctx.getAssets();
        dataDir = new File(ctx.getFilesDir(), "data");
        photos = new File(dataDir, "photos");
        photos.mkdirs();
        clothesFile = new File(dataDir, "clothes.json");
        profilesFile = new File(dataDir, "profiles.json");
        clothes = readArray(clothesFile);
        profiles = readArray(profilesFile);
    }

    /** Boş bir port bulur (8080'den başlar) ve dinlemeye başlar. */
    void start() throws IOException {
        for (int p = 8080; p < 8090; p++) {
            try {
                ServerSocket s = new ServerSocket();
                s.setReuseAddress(true);
                s.bind(new InetSocketAddress(p));
                server = s; port = p; break;
            } catch (IOException ignored) { }
        }
        if (server == null) throw new IOException("Port bulunamadı");
        Thread t = new Thread(() -> {
            while (!server.isClosed()) {
                try { Socket c = server.accept(); pool.execute(() -> handle(c)); } catch (IOException e) { break; }
            }
        }, "aski-server");
        t.setDaemon(true);
        t.start();
        pinger.scheduleAtFixedRate(() -> broadcastRaw(": ping\n\n"), 25, 25, TimeUnit.SECONDS);
    }

    void stop() {
        try { if (server != null) server.close(); } catch (IOException ignored) { }
        pinger.shutdownNow();
        pool.shutdownNow();
    }

    // ── İstek işleme ─────────────────────────────────────────────

    private void handle(Socket sock) {
        boolean keep = false;
        try {
            sock.setSoTimeout(30000);
            InputStream in = sock.getInputStream();
            OutputStream out = sock.getOutputStream();
            String head = readHead(in);
            if (head == null) return;
            String[] lines = head.split("\r\n");
            String[] rl = lines[0].split(" ");
            if (rl.length < 2) return;
            String method = rl[0];
            String path = rl[1];
            int q = path.indexOf('?');
            if (q >= 0) path = path.substring(0, q);
            path = URLDecoder.decode(path, "UTF-8");
            int len = 0;
            for (String l : lines) {
                int i = l.indexOf(':');
                if (i > 0 && l.substring(0, i).trim().equalsIgnoreCase("content-length")) len = Integer.parseInt(l.substring(i + 1).trim());
            }
            if (len > MAX_BODY) { json(out, 413, err("Fotoğraf çok büyük")); return; }
            byte[] body = new byte[len];
            int read = 0;
            while (read < len) { int n = in.read(body, read, len - read); if (n < 0) break; read += n; }

            if (path.startsWith("/api/")) keep = api(method, path, new String(body, StandardCharsets.UTF_8), out, sock);
            else serveStatic(path, out);
        } catch (Exception e) {
            // bağlantı koptu ya da hatalı istek: sessizce kapat
        } finally {
            if (!keep) try { sock.close(); } catch (IOException ignored) { }
        }
    }

    private static String readHead(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int s = 0, c;
        while ((c = in.read()) != -1) {
            b.write(c);
            s = (c == '\r' || c == '\n') ? s + 1 : 0;
            if (s == 4) return b.toString("UTF-8");
            if (b.size() > 16384) return null;
        }
        return null;
    }

    /** true dönerse bağlantı açık kalır (canlı haber akışı). */
    private boolean api(String method, String path, String body, OutputStream out, Socket sock) throws Exception {
        if (path.equals("/api/info") && method.equals("GET")) {
            JSONObject o = new JSONObject();
            o.put("app", "aski");
            JSONArray urls = new JSONArray();
            for (String ip : lanIps()) urls.put("http://" + ip + ":" + port + "/");
            o.put("urls", urls);
            synchronized (lock) { o.put("count", clothes.length()); }
            json(out, 200, o.toString());
            return false;
        }
        if (path.equals("/api/clothes") && method.equals("GET")) { synchronized (lock) { json(out, 200, clothes.toString()); } return false; }
        if (path.equals("/api/profiles") && method.equals("GET")) { synchronized (lock) { json(out, 200, profiles.toString()); } return false; }

        if (path.equals("/api/events") && method.equals("GET")) {
            sock.setSoTimeout(0);
            out.write(("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-store\r\nConnection: keep-alive\r\n\r\nretry: 3000\n\n").getBytes(StandardCharsets.UTF_8));
            out.flush();
            listeners.add(out);
            return true;
        }

        if (path.equals("/api/profiles") && method.equals("POST")) {
            JSONObject b = new JSONObject(body);
            String name = clean(b.optString("name"), 24);
            if (name.isEmpty()) { json(out, 400, err("İsim gerekli")); return false; }
            JSONObject prof;
            synchronized (lock) {
                if (profiles.length() >= 12) { json(out, 400, err("En fazla 12 profil olabilir")); return false; }
                String color = b.optString("color");
                prof = new JSONObject();
                prof.put("id", "p" + hex(4));
                prof.put("name", name);
                prof.put("color", PCOLORS.contains(color) ? color : PCOLORS.get(profiles.length() % PCOLORS.size()));
                profiles.put(prof);
                write(profilesFile, profiles);
            }
            broadcastProfiles(null);
            json(out, 201, prof.toString());
            return false;
        }

        Matcher pd = Pattern.compile("^/api/profiles/(p[0-9a-f]{8})$").matcher(path);
        if (pd.matches() && method.equals("DELETE")) {
            String id = pd.group(1);
            synchronized (lock) {
                if (indexOf(profiles, id) < 0) { json(out, 404, err("Bulunamadı")); return false; }
                profiles.remove(indexOf(profiles, id));
                JSONArray keep = new JSONArray();
                for (int i = 0; i < clothes.length(); i++) {
                    JSONObject c = clothes.getJSONObject(i);
                    if (id.equals(c.optString("profile"))) new File(dataDir, c.optString("photo")).delete();
                    else keep.put(c);
                }
                clothes = keep;
                write(clothesFile, clothes); write(profilesFile, profiles);
            }
            broadcastProfiles(id);
            json(out, 200, "{\"ok\":true}");
            return false;
        }

        if (path.equals("/api/clothes") && method.equals("POST")) {
            JSONObject b = new JSONObject(body);
            Matcher m = Pattern.compile("^data:image/(jpeg|webp|png);base64,([A-Za-z0-9+/=]+)$").matcher(b.optString("photo"));
            if (!m.matches()) { json(out, 400, err("Fotoğraf eksik")); return false; }
            JSONObject item = new JSONObject();
            synchronized (lock) {
                String profile = b.optString("profile");
                if (indexOf(profiles, profile) < 0) { json(out, 400, err("Önce bir profil seç")); return false; }
                String id = hex(6);
                String ext = m.group(1).equals("jpeg") ? "jpg" : m.group(1);
                try (FileOutputStream fo = new FileOutputStream(new File(photos, id + "." + ext))) { fo.write(Base64.decode(m.group(2), Base64.DEFAULT)); }
                String cat = b.optString("cat");
                int warmth = (int) Math.round(b.optDouble("warmth", 3));
                String color = b.optString("color");
                JSONArray tags = new JSONArray();
                JSONArray inTags = b.optJSONArray("tags");
                if (inTags != null) for (int i = 0; i < inTags.length(); i++) if (TAGS.contains(inTags.optString(i))) tags.put(inTags.optString(i));
                item.put("id", id);
                item.put("profile", profile);
                item.put("name", clean(b.optString("name"), 40));
                item.put("cat", CATS.contains(cat) ? cat : "ust");
                item.put("warmth", Math.max(1, Math.min(5, warmth)));
                item.put("color", color.matches("^#[0-9a-fA-F]{6}$") ? color : "#888888");
                item.put("tags", tags);
                item.put("photo", "photos/" + id + "." + ext);
                item.put("added", System.currentTimeMillis());
                JSONArray next = new JSONArray();
                next.put(item);
                for (int i = 0; i < clothes.length(); i++) next.put(clothes.get(i));
                clothes = next;
                write(clothesFile, clothes);
            }
            broadcast("added", item.toString());
            json(out, 201, item.toString());
            return false;
        }

        Matcher cd = Pattern.compile("^/api/clothes/([0-9a-f]{12})$").matcher(path);
        if (cd.matches() && method.equals("DELETE")) {
            String id = cd.group(1);
            synchronized (lock) {
                int i = indexOf(clothes, id);
                if (i < 0) { json(out, 404, err("Bulunamadı")); return false; }
                new File(dataDir, clothes.getJSONObject(i).optString("photo")).delete();
                clothes.remove(i);
                write(clothesFile, clothes);
            }
            broadcast("removed", "{\"id\":\"" + id + "\"}");
            json(out, 200, "{\"ok\":true}");
            return false;
        }

        json(out, 404, err("Yok"));
        return false;
    }

    private void serveStatic(String path, OutputStream out) throws IOException {
        if (path.equals("/")) path = "/index.html";
        if (path.contains("..")) { send(out, 403, "text/plain", "Yasak".getBytes(StandardCharsets.UTF_8), "no-store"); return; }
        String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        String type = TYPES.containsKey(ext) ? TYPES.get(ext) : "application/octet-stream";
        InputStream in;
        long size = -1;
        String cache;
        if (path.startsWith("/photos/")) {
            File f = new File(dataDir, path.substring(1));
            if (!f.isFile()) { notFound(out); return; }
            in = new FileInputStream(f); size = f.length();
            cache = "public, max-age=31536000, immutable";
        } else {
            try { in = assets.open(path.substring(1)); } catch (IOException e) { notFound(out); return; }
            cache = path.startsWith("/vendor/") ? "public, max-age=2592000" : "no-cache";
        }
        try (InputStream src = in) {
            StringBuilder h = new StringBuilder("HTTP/1.1 200 OK\r\nContent-Type: ").append(type)
                .append("\r\nCache-Control: ").append(cache).append("\r\nConnection: close\r\n");
            if (size >= 0) h.append("Content-Length: ").append(size).append("\r\n");
            h.append("\r\n");
            out.write(h.toString().getBytes(StandardCharsets.UTF_8));
            byte[] buf = new byte[16384];
            int n;
            while ((n = src.read(buf)) > 0) out.write(buf, 0, n);
            out.flush();
        }
    }

    // ── Yardımcılar ─────────────────────────────────────────────

    private void broadcastProfiles(String removed) {
        try {
            JSONObject o = new JSONObject();
            synchronized (lock) { o.put("profiles", new JSONArray(profiles.toString())); }
            if (removed != null) o.put("removed", removed);
            broadcast("profile", o.toString());
        } catch (Exception ignored) { }
    }

    private void broadcast(String type, String data) { broadcastRaw("event: " + type + "\ndata: " + data + "\n\n"); }

    private void broadcastRaw(String msg) {
        byte[] b = msg.getBytes(StandardCharsets.UTF_8);
        for (OutputStream o : listeners) {
            try { synchronized (o) { o.write(b); o.flush(); } } catch (IOException e) { listeners.remove(o); }
        }
    }

    private static void json(OutputStream out, int code, String body) throws IOException {
        send(out, code, "application/json; charset=utf-8", body.getBytes(StandardCharsets.UTF_8), "no-store");
    }

    private static void notFound(OutputStream out) throws IOException {
        send(out, 404, "text/plain; charset=utf-8", "Bulunamadı".getBytes(StandardCharsets.UTF_8), "no-store");
    }

    private static void send(OutputStream out, int code, String type, byte[] body, String cache) throws IOException {
        String status = code == 200 ? "OK" : code == 201 ? "Created" : code == 404 ? "Not Found" : code == 413 ? "Payload Too Large" : code == 403 ? "Forbidden" : "Bad Request";
        String h = "HTTP/1.1 " + code + " " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length
            + "\r\nCache-Control: " + cache + "\r\nConnection: close\r\n\r\n";
        out.write(h.getBytes(StandardCharsets.UTF_8));
        out.write(body);
        out.flush();
    }

    private static String err(String m) { return "{\"error\":" + JSONObject.quote(m) + "}"; }

    private static String clean(String s, int n) {
        s = s == null ? "" : s.replaceAll("[\\u0000-\\u001f<>]", "").trim();
        return s.length() > n ? s.substring(0, n) : s;
    }

    private String hex(int bytes) {
        byte[] b = new byte[bytes];
        rnd.nextBytes(b);
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format(Locale.ROOT, "%02x", x));
        return s.toString();
    }

    private static int indexOf(JSONArray a, String id) {
        for (int i = 0; i < a.length(); i++) if (id.equals(a.optJSONObject(i).optString("id"))) return i;
        return -1;
    }

    private static JSONArray readArray(File f) {
        try (FileInputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
            return new JSONArray(b.toString("UTF-8"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static void write(File f, JSONArray a) throws IOException {
        File tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(a.toString().getBytes(StandardCharsets.UTF_8)); }
        if (!tmp.renameTo(f)) throw new IOException("Kaydedilemedi");
    }

    /** Wi-Fi adresleri önce gelir: karekod telefonun ulaşabileceği adresi göstersin. */
    static List<String> lanIps() {
        List<String> wifi = new ArrayList<>(), other = new ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address)) continue;
                    (ni.getName().startsWith("wlan") || ni.getName().startsWith("ap") ? wifi : other).add(a.getHostAddress());
                }
            }
        } catch (Exception ignored) { }
        wifi.addAll(other);
        return wifi;
    }
}
