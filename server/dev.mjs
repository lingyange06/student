import { fork } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { loadEnv } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const require = createRequire(import.meta.url)
const port = Number(process.env.PORT || loadEnv('development', root, '').PORT || 5181)
const api = 'http://127.0.0.1:' + port
let backend
let vite
let stopping = false

function stop(code = 0) {
  if (stopping) return
  stopping = true
  vite?.kill()
  backend?.kill()
  process.exitCode = code
}
process.once('SIGINT', () => stop())
process.once('SIGTERM', () => stop())
if (process.send) process.once('disconnect', () => stop())

async function alreadyRunning() {
  try {
    const response = await fetch(api + '/api/health', { signal: AbortSignal.timeout(1200) })
    const data = await response.json()
    return response.ok && typeof data.ok === 'boolean' && typeof data.model === 'string'
  } catch { return false }
}

try {
  if (!await alreadyRunning()) {
    backend = fork(new URL('./index.mjs', import.meta.url), [], {
      cwd: root, env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    })
    await new Promise((resolve, reject) => {
      backend.once('message', message => message?.ready && resolve())
      backend.once('error', reject)
      backend.once('exit', () => reject(new Error('课堂服务启动失败，请检查端口 ' + port)))
    })
    backend.once('exit', code => stop(code ?? 1))
  }
  if (!stopping) {
    const viteBin = join(dirname(require.resolve('vite/package.json')), 'bin', 'vite.js')
    vite = fork(viteBin, ['--port', '5173', '--open', ...process.argv.slice(2)], {
      cwd: root, env: { ...process.env, STUDENT_API_TARGET: api },
    })
    vite.once('exit', code => stop(code ?? 0))
    vite.once('error', error => { console.error(error.message); stop(1) })
  }
} catch (error) {
  console.error(error.message)
  stop(1)
}
