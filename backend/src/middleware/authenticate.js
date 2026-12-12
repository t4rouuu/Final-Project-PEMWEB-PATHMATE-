import jwt from 'jsonwebtoken'

export function authenticate(request, response, next) {
  const authorization = request.headers.authorization
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null

  if (!token) {
    return response.status(401).json({ message: 'Silakan login untuk melanjutkan.' })
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    if (typeof payload !== 'object' || typeof payload.userId !== 'string') {
      return response.status(401).json({ message: 'Token tidak valid.' })
    }
    request.userId = payload.userId
    next()
  } catch {
    return response.status(401).json({ message: 'Token tidak valid atau sudah kedaluwarsa.' })
  }
}
