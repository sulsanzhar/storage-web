export const isImageFile = (file) => /^image\/(jpeg|png|heic|heif)(?:-sequence)?$/i.test(file.type) || /\.(jpe?g|png|heic|heif)$/i.test(file.name)
export const isHeicFile = (file) => /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name)

async function withTimeout(promise, ms, message) {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms) }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

function checkImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('Не удалось прочитать фото. Выберите другой файл.'))
    image.src = url
  })
}

export async function preparePhoto(file) {
  let blob = file
  if (isHeicFile(file)) {
    try {
      blob = await withTimeout(
        import('heic-to').then(({ heicTo }) => heicTo({ blob: file, type: 'image/jpeg', quality: 0.9 })),
        30000,
        'Конвертация HEIC заняла слишком много времени',
      )
    } catch {
      throw new Error('Не удалось обработать HEIC. Выберите другое фото или сохраните его как JPG.')
    }
  }

  const url = URL.createObjectURL(blob)
  try {
    await withTimeout(checkImage(url), 15000, 'Не удалось прочитать фото. Попробуйте другой файл.')
    return { url, blob }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}
