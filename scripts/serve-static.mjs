#!/usr/bin/env node

import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..')
const defaultRoot = path.join(repoRoot, 'site')
const defaultHost = '127.0.0.1'
const defaultPort = 4173

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

function parseArgs(argv) {
  let root = defaultRoot
  let host = defaultHost
  let port = Number(process.env.PORT ?? defaultPort)
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    const value = argv[index + 1]
    if (argument === '--root' && value) {
      root = path.resolve(value)
      index += 1
    } else if (argument === '--host' && value) {
      host = value
      index += 1
    } else if (argument === '--port' && value) {
      port = Number(value)
      index += 1
    } else {
      throw new Error(`未知或缺少参数: ${argument}`)
    }
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`无效端口: ${port}`)
  }
  return { root, host, port }
}

function isInside(root, candidate) {
  const relative = path.relative(root, candidate)
  return (
    relative === '' ||
    (relative !== '..' &&
      !relative.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relative))
  )
}

export function createStaticServer(rootInput) {
  const root = path.resolve(rootInput)
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new Error(`站点目录不存在: ${root}`)
  }

  return http.createServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' })
      response.end('Method Not Allowed')
      return
    }

    let parsedUrl
    try {
      parsedUrl = new URL(request.url ?? '/', 'http://127.0.0.1')
    } catch {
      response.writeHead(400)
      response.end('Bad Request')
      return
    }

    let pathname
    try {
      pathname = decodeURIComponent(parsedUrl.pathname)
    } catch {
      response.writeHead(400)
      response.end('Bad Request')
      return
    }

    let candidate = path.resolve(root, `.${pathname}`)
    if (!isInside(root, candidate)) {
      response.writeHead(403)
      response.end('Forbidden')
      return
    }

    let stat
    try {
      stat = fs.statSync(candidate)
    } catch {
      stat = null
    }

    if (stat?.isDirectory() && !pathname.endsWith('/')) {
      response.writeHead(301, { Location: `${pathname}/${parsedUrl.search}` })
      response.end()
      return
    }
    if (stat?.isDirectory()) {
      candidate = path.join(candidate, 'index.html')
      try {
        stat = fs.statSync(candidate)
      } catch {
        stat = null
      }
    }

    if (!stat?.isFile()) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      response.end('Not Found')
      return
    }

    const headers = {
      'Content-Type':
        MIME_TYPES[path.extname(candidate).toLowerCase()] ??
        'application/octet-stream',
      'Cache-Control': 'no-store',
      'Content-Length': stat.size,
    }
    response.writeHead(200, headers)
    if (request.method === 'HEAD') {
      response.end()
      return
    }
    fs.createReadStream(candidate)
      .on('error', () => response.destroy())
      .pipe(response)
  })
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2))
    const server = createStaticServer(options.root)
    server.listen(options.port, options.host, () => {
      console.log(
        `Serving ${options.root} at http://${options.host}:${options.port}/`,
      )
    })
    const shutdown = () => server.close(() => process.exit(0))
    process.on('SIGINT', shutdown)
    process.on('SIGTERM', shutdown)
  } catch (error) {
    console.error(
      `静态服务器启动失败: ${error instanceof Error ? error.message : String(error)}`,
    )
    process.exitCode = 1
  }
}
