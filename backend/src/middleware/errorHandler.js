export function errorHandler(error, request, response, next) {
  if (response.headersSent) return next(error)

  if (error.code === 'P2002') {
    const fields = Array.isArray(error.meta?.target) ? error.meta.target : []
    const field = fields[0] || 'data'
    return response.status(409).json({
      message: `${field} sudah digunakan.`,
      errors: { [field]: [`${field} sudah digunakan.`] },
    })
  }

  if (error.code === 'P2003') {
    return response.status(400).json({ message: 'Data yang dipilih tidak ditemukan.' })
  }

  if (error.status === 400) {
    return response.status(400).json({ message: 'Request tidak valid.' })
  }

  console.error(error)
  return response.status(500).json({ message: 'Terjadi kesalahan pada server.' })
}
