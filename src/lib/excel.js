import * as XLSX from 'xlsx'

// filas: array de objetos { 'Columna': valor }
export function exportarExcel(nombreArchivo, hojas) {
  const libro = XLSX.utils.book_new()
  for (const { nombre, filas } of hojas) {
    const hoja = XLSX.utils.json_to_sheet(filas.length ? filas : [{ Aviso: 'Sin datos' }])
    // Ancho de columnas aproximado
    const columnas = Object.keys(filas[0] || { Aviso: '' })
    hoja['!cols'] = columnas.map((c) => ({
      wch: Math.min(40, Math.max(c.length, ...filas.map((f) => String(f[c] ?? '').length)) + 2),
    }))
    XLSX.utils.book_append_sheet(libro, hoja, nombre.slice(0, 31))
  }
  XLSX.writeFile(libro, `${nombreArchivo}.xlsx`)
}
