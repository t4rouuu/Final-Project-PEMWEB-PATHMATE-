import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import authRoutes from './routes/auth.js'
import skillRoutes from './routes/skills.js'
import userRoutes from './routes/users.js'
import opportunityRoutes from './routes/opportunities.js'
import applicationRoutes from './routes/applications.js'
import teamRoutes from './routes/teams.js'
import goalRoutes from './routes/goals.js'
import dashboardRoutes from './routes/dashboard.js'
import { errorHandler } from './middleware/errorHandler.js'

const app = express()
const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map((origin) => origin.trim())
  : ['http://localhost:5173', 'http://127.0.0.1:5173']

app.use(cors({ origin: allowedOrigins }))
app.use(express.json())

app.get('/api/health', (request, response) => {
  response.json({ status: 'ok' })
})

app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api', skillRoutes)
app.use('/api', opportunityRoutes)
app.use('/api', applicationRoutes)
app.use('/api', teamRoutes)
app.use('/api', goalRoutes)
app.use('/api', dashboardRoutes)

app.use((request, response) => {
  response.status(404).json({ message: 'Endpoint tidak ditemukan.' })
})

app.use(errorHandler)

export default app
