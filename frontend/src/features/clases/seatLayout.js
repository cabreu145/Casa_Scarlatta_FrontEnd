export const SLOW_MATS = [
  { id: 'R1-S1', num: '01', row: 1 },
  { id: 'R1-S2', num: '03', row: 1 },
  // position 3 of row 1 is the coach — no mat 05
  { id: 'R1-S4', num: '07', row: 1 },
  { id: 'R1-S5', num: '09', row: 1 },
  { id: 'R2-S1', num: '02', row: 2 },
  { id: 'R2-S2', num: '04', row: 2 },
  { id: 'R2-S3', num: '06', row: 2 },
  { id: 'R2-S4', num: '08', row: 2 },
  { id: 'R2-S5', num: '10', row: 2 },
]

export function buildStrydeLayout() {
  return [
    {
      rowType: 'bench',
      ariaLabel: 'Bancos fila trasera',
      equipment: [
        { id: 'R1-S1', row: 1, col: 1, type: 'bench', label: 'Banco', num: '06', mode: 'rotation' },
        { id: 'R1-S2', row: 1, col: 2, type: 'bench', label: 'Banco', num: '07', mode: 'static' },
        { id: 'R1-S3', row: 1, col: 3, type: 'bench', label: 'Banco', num: '08', mode: 'static' },
        { id: 'R1-S4', row: 1, col: 4, type: 'bench', label: 'Banco', num: '09', mode: 'static' },
      ],
    },
    {
      rowType: 'bench',
      ariaLabel: 'Bancos fila delantera',
      equipment: [
        { id: 'R2-S1', row: 2, col: 1, type: 'bench', label: 'Banco', num: '05', mode: 'rotation' },
        { id: 'R2-S2', row: 2, col: 2, type: 'bench', label: 'Banco', num: '04', mode: 'rotation' },
        { id: 'R2-S3', row: 2, col: 3, type: 'bench', label: 'Banco', num: '03', mode: 'rotation' },
        { id: 'R2-S4', row: 2, col: 4, type: 'bench', label: 'Banco', num: '02', mode: 'rotation' },
        { id: 'R2-S5', row: 2, col: 5, type: 'bench', label: 'Banco', num: '01', mode: 'rotation' },
      ],
    },
    {
      rowType: 'treadmill',
      ariaLabel: 'Caminadoras',
      equipment: [
        { id: 'R3-S1', row: 3, col: 1, type: 'treadmill', label: 'Caminadora', num: '06', mode: 'rotation' },
        { id: 'R3-S2', row: 3, col: 2, type: 'treadmill', label: 'Caminadora', num: '05', mode: 'rotation' },
        { id: 'R3-S3', row: 3, col: 3, type: 'treadmill', label: 'Caminadora', num: '04', mode: 'rotation' },
        { id: 'R3-S4', row: 3, col: 4, type: 'treadmill', label: 'Caminadora', num: '03', mode: 'rotation' },
        { id: 'R3-S5', row: 3, col: 5, type: 'treadmill', label: 'Caminadora', num: '02', mode: 'rotation' },
        { id: 'R3-S6', row: 3, col: 6, type: 'treadmill', label: 'Caminadora', num: '01', mode: 'rotation' },
      ],
    },
  ]
}

export function getRotationBlocks(startType) {
  return startType === 'bench'
    ? ['bench', 'treadmill', 'bench', 'treadmill']
    : ['treadmill', 'bench', 'treadmill', 'bench']
}
