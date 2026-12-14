import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { once } from 'node:events'

const require = createRequire(import.meta.url)
const mode = process.argv[2] === 'start' ? 'start' : 'dev'
const apiPort = Number(process.env.LAUNCHPAD_API_PORT || 3142)
const webPort = Number(process.env.PORT || process.env.LAUNCHPAD_WEB_PORT || 3000)
const webHost = process.env.HOST || (mode === 'start' ? '0.0.0.0' : '127.0.0.1')

if (mode === 'start' && !process.env.NODE_ENV) process.env.NODE_ENV = 'production'

const { server } = await import('../backend/server.js')

server.listen(apiPort, '127.0.0.1')
await once(server, 'listening')

const child = spawn(
  process.execPath,
  [require.resolve('next/dist/bin/next'), mode, '--hostname', webHost, '--port', String(webPort)],
  {
    stdio: 'inherit',
    env: process.env,
  }
)

function stop() {
  child.kill()
  server.close()
}

process.once('SIGINT', stop)
process.once('SIGTERM', stop)
child.once('error', error => {
  console.error(error)
  process.exitCode = 1
  server.close()
})
child.once('exit', code => {
  process.exitCode = code ?? 0
  server.close()
})
