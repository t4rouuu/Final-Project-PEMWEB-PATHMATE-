import 'dotenv/config'
import app from './app.js'
import { prisma } from './lib/prisma.js'

const port = Number(process.env.PORT || 3000)

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL belum diatur. Salin .env.example menjadi .env dan isi koneksi PostgreSQL.')
}

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET harus diisi dengan secret acak minimal 32 karakter.')
}

const server = app.listen(port, () => {
  console.log(`PATHMATE API berjalan di http://localhost:${port}`)
})

async function stopServer() {
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
}

process.on('SIGINT', stopServer)
process.on('SIGTERM', stopServer)
