 

export function solve(A, b) {
  const n = A.length
  const M = A.map((row, i) => [...row, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    ;[M[c], M[p]] = [M[p], M[c]]
    const piv = M[c][c] || 1e-12
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = M[r][c] / piv
      if (!f) continue
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12))
}

export function standardize(rows) {
  const d = rows[0].length
  const mean = Array(d).fill(0)
  const std = Array(d).fill(0)
  rows.forEach((r) => r.forEach((v, j) => { mean[j] += v / rows.length }))
  rows.forEach((r) => r.forEach((v, j) => { std[j] += (v - mean[j]) ** 2 / rows.length }))
  for (let j = 0; j < d; j++) std[j] = Math.sqrt(std[j]) || 1
  return { mean, std, apply: (r) => r.map((v, j) => (v - mean[j]) / std[j]) }
}

 
export function ridge(X, y, lambda = 1) {
  const sc = standardize(X)
  const Z = X.map(sc.apply).map((r) => [1, ...r])
  const d = Z[0].length
  const A = Array.from({ length: d }, () => Array(d).fill(0))
  const b = Array(d).fill(0)
  Z.forEach((r, i) => {
    for (let a = 0; a < d; a++) {
      b[a] += r[a] * y[i]
      for (let c = 0; c < d; c++) A[a][c] += r[a] * r[c]
    }
  })
  for (let a = 1; a < d; a++) A[a][a] += lambda
  const w = solve(A, b)
  return (x) => {
    const z = [1, ...sc.apply(x)]
    return z.reduce((s, v, i) => s + v * w[i], 0)
  }
}

export const cosine = (a, b) => {
  let dot = 0; let na = 0; let nb = 0
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2 }
  return dot / (Math.sqrt(na * nb) || 1)
}
