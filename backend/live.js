/**
 * Live updates for the admin panel and staff dashboards.
 *
 * A tiny dependency-free WebSocket server (RFC 6455) on the same HTTP server, path "/ws".
 * Every successful write request (POST / PUT / PATCH / DELETE on /api/*) tells the connected screens
 * "something changed", and they quietly re-load their data - no manual refresh needed.
 * Only small JSON messages are exchanged; the data itself is always fetched through the normal,
 * authenticated REST API. A version counter (GET /api/live/version) lets clients fall back to polling
 * when a proxy does not allow WebSockets.
 */
import crypto from 'crypto'

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const MAX_CLIENTS = 3000
const MAX_FRAME = 16 * 1024

const encodeFrame = (opcode, payload = Buffer.alloc(0)) => {
  const len = payload.length
  let header
  if (len < 126) {
    header = Buffer.from([0x80 | opcode, len])
  } else if (len < 65536) {
    header = Buffer.alloc(4)
    header[0] = 0x80 | opcode
    header[1] = 126
    header.writeUInt16BE(len, 2)
  } else {
    header = Buffer.alloc(10)
    header[0] = 0x80 | opcode
    header[1] = 127
    header.writeBigUInt64BE(BigInt(len), 2)
  }
  return Buffer.concat([header, payload])
}

// "/api/admin/caregiver/12/status" -> { topic: 'caregiver', target: { kind: 'caregiver', id: 12 } }
const describeRequest = (method, path) => {
  const parts = path.split('/').filter(Boolean) // ['api', 'admin', 'caregiver', '12', 'status']
  if (parts[0] !== 'api') return null
  const rest = parts.slice(1)
  if (rest[0] === 'admin') rest.shift()
  if (!rest.length) return null
  const topic = rest[0]
  // login / OTP / tracking calls change no data anyone is looking at
  if (['auth', 'live', 'analytics', 'track'].includes(topic)) return null
  let target = null
  if (/^(caregiver|caregivers|caretaker)$/.test(topic) && /^\d+$/.test(rest[1] || '')) target = { kind: 'caregiver', id: Number(rest[1]) }
  if (/^(mtp|mtps)$/.test(topic) && /^\d+$/.test(rest[1] || '')) target = { kind: 'mtp', id: Number(rest[1]) }
  return { topic, target }
}

export function createLiveHub({ verify }) {
  const clients = new Set()
  let version = 0
  const pending = new Map() // coalesces bursts of writes into one message per topic/target
  let flushTimer = null

  const send = (client, obj) => {
    if (client.socket.destroyed) return
    try {
      client.socket.write(encodeFrame(0x1, Buffer.from(JSON.stringify(obj))))
    } catch {
      /* the close handler cleans up */
    }
  }

  const matches = (client, target) => {
    if (!client.role) return false
    if (client.role === 'admin') return true
    if (!target) return true
    return target.kind === (client.isMtp ? 'mtp' : 'caregiver') && target.id === client.id
  }

  const flush = () => {
    flushTimer = null
    for (const ev of pending.values()) {
      version++
      const msg = { type: 'change', topic: ev.topic, v: version }
      for (const c of clients) if (matches(c, ev.target)) send(c, msg)
    }
    pending.clear()
  }

  const publish = (topic, target) => {
    pending.set(`${topic}:${target ? `${target.kind}${target.id}` : ''}`, { topic, target })
    if (!flushTimer) flushTimer = setTimeout(flush, 250)
  }

  const middleware = (req, res, next) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) || !req.path.startsWith('/api/')) return next()
    res.on('finish', () => {
      if (res.statusCode >= 400) return
      const info = describeRequest(req.method, req.path)
      if (info) publish(info.topic, info.target)
    })
    next()
  }

  const close = (client, code = 1000) => {
    if (!client.socket.destroyed) {
      try {
        const payload = Buffer.alloc(2)
        payload.writeUInt16BE(code, 0)
        client.socket.end(encodeFrame(0x8, payload))
      } catch {
        client.socket.destroy()
      }
    }
    clients.delete(client)
  }

  const handleMessage = (client, text) => {
    let msg
    try {
      msg = JSON.parse(text)
    } catch {
      return
    }
    if (msg.type === 'ping') return send(client, { type: 'pong' })
    if (msg.type !== 'auth' || client.role) return
    try {
      const decoded = verify(String(msg.token || ''))
      if (decoded.role === 'admin') {
        client.role = 'admin'
      } else if (decoded.role === 'caretaker') {
        client.role = 'caretaker'
        client.id = Number(decoded.id)
        client.isMtp = !!decoded.isMtp
      } else {
        send(client, { type: 'unauthorized' })
        return close(client, 1008)
      }
      clearTimeout(client.authTimer)
      send(client, { type: 'ready', v: version })
    } catch {
      send(client, { type: 'unauthorized' })
      close(client, 1008)
    }
  }

  const onData = (client, chunk) => {
    client.alive = true
    client.buf = Buffer.concat([client.buf, chunk])
    for (;;) {
      const b = client.buf
      if (b.length < 2) return
      const opcode = b[0] & 0x0f
      const masked = (b[1] & 0x80) !== 0
      let len = b[1] & 0x7f
      let offset = 2
      if (len === 126) {
        if (b.length < 4) return
        len = b.readUInt16BE(2)
        offset = 4
      } else if (len === 127) {
        if (b.length < 10) return
        const big = b.readBigUInt64BE(2)
        if (big > BigInt(MAX_FRAME)) return close(client, 1009)
        len = Number(big)
        offset = 10
      }
      if (len > MAX_FRAME) return close(client, 1009)
      if (!masked) return close(client, 1002) // clients must mask their frames
      if (b.length < offset + 4 + len) return
      const mask = b.subarray(offset, offset + 4)
      const payload = Buffer.from(b.subarray(offset + 4, offset + 4 + len))
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4]
      client.buf = b.subarray(offset + 4 + len)
      if (opcode === 0x1) handleMessage(client, payload.toString('utf8'))
      else if (opcode === 0x8) return close(client)
      else if (opcode === 0x9) client.socket.write(encodeFrame(0xa, payload))
      else if (opcode === 0xa) continue
      else return close(client, 1003)
    }
  }

  const attach = (server) => {
    server.on('upgrade', (req, socket) => {
      const path = String(req.url || '').split('?')[0]
      const key = req.headers['sec-websocket-key']
      if (path !== '/ws' || !key || String(req.headers.upgrade || '').toLowerCase() !== 'websocket' || clients.size >= MAX_CLIENTS) {
        socket.destroy()
        return
      }
      const accept = crypto.createHash('sha1').update(key + GUID).digest('base64')
      socket.write(
        `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`
      )
      socket.setNoDelay(true)
      socket.setTimeout(0)
      const client = { socket, buf: Buffer.alloc(0), role: '', id: 0, isMtp: false, alive: true, authTimer: null }
      clients.add(client)
      client.authTimer = setTimeout(() => !client.role && close(client, 1008), 10000)
      socket.on('data', (chunk) => onData(client, chunk))
      const drop = () => {
        clearTimeout(client.authTimer)
        clients.delete(client)
      }
      socket.on('close', drop)
      socket.on('error', drop)
      socket.on('end', drop)
    })
    // heartbeat: drop connections that stopped answering
    const beat = setInterval(() => {
      for (const c of clients) {
        if (!c.alive) {
          c.socket.destroy()
          clients.delete(c)
          continue
        }
        c.alive = false
        try {
          c.socket.write(encodeFrame(0x9))
        } catch {
          /* ignore */
        }
      }
    }, 30000)
    beat.unref?.()
  }

  return { attach, middleware, publish, version: () => version, size: () => clients.size }
}
