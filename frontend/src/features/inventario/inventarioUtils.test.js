import { describe, expect, test } from 'vitest'
import {
  contarPorCategoria,
  estadoStock,
  filtrarProductos,
  porcentajeStock,
  resumenInventario,
  textoStock,
} from './inventarioUtils'

const productos = [
  { id: 1, name: 'Agua 1 lt', categoryId: 1, category: 'Bebidas', priceMxn: 30, stock: 13, isActive: true },
  { id: 2, name: 'agua 500ml', categoryId: 1, category: 'Bebidas', priceMxn: 15, stock: 0, isActive: true },
  { id: 3, name: 'Barrita', categoryId: 2, category: 'Snacks', priceMxn: 25, stock: 3, isActive: true },
  { id: 4, name: 'Toalla vieja', categoryId: 2, category: 'Snacks', priceMxn: 99, stock: 8, isActive: false, status: 'inactive' },
]

describe('inventarioUtils', () => {
  test('estado y texto del stock', () => {
    expect(estadoStock(0)).toBe('agotado')
    expect(estadoStock(5)).toBe('bajo')
    expect(estadoStock(6)).toBe('ok')
    expect(textoStock(0)).toBe('Agotado')
    expect(textoStock(1)).toBe('Queda 1 pieza')
    expect(textoStock(13)).toBe('13 piezas')
  })

  test('resumen solo cuenta productos activos', () => {
    expect(resumenInventario(productos)).toEqual({
      activos: 3, inactivos: 1, piezas: 16, valor: 13 * 30 + 3 * 25, bajos: 1, agotados: 1,
    })
  })

  test('filtra por estado, categoría y texto sin acentos; urgentes primero', () => {
    expect(filtrarProductos(productos).map((p) => p.id)).toEqual([2, 3, 1])
    expect(filtrarProductos(productos, { estado: 'inactivo' }).map((p) => p.id)).toEqual([4])
    expect(filtrarProductos(productos, { estado: 'bajo' }).map((p) => p.id)).toEqual([3])
    expect(filtrarProductos(productos, { categoriaId: 1 }).map((p) => p.id)).toEqual([2, 1])
    expect(filtrarProductos(productos, { busqueda: 'AGUA' }).map((p) => p.id)).toEqual([2, 1])
  })

  test('cuenta productos activos por categoría y calcula la barra', () => {
    const conteo = contarPorCategoria(productos)
    expect(conteo.get('1')).toBe(2)
    expect(conteo.get('2')).toBe(1)
    expect(porcentajeStock(10)).toBe(50)
    expect(porcentajeStock(40)).toBe(100)
    expect(porcentajeStock(-2)).toBe(0)
  })
})
