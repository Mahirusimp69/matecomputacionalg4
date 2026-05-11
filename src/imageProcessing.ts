/** Comprueba si el archivo es una imagen JPG o JPEG segun la extension del nombre. */
export function validarFormatoImagen(file: File): boolean {
  const ext = file.name.toLowerCase();
  return ext.endsWith('.jpg') || ext.endsWith('.jpeg');
}

/**
 * Verifica que todos los pixeles sean aproximadamente escala de grises
 * (R, G y B similares en cada pixel, con tolerancia de 5 unidades).
 */
export function validarEscalaGrises(imageData: ImageData): boolean {
  const { data } = imageData;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (Math.abs(r - g) > 5 || Math.abs(r - b) > 5 || Math.abs(g - b) > 5) {
      return false;
    }
  }
  return true;
}

/**
 * Construye una matriz 2D de luminosidades (0-255) a partir de `ImageData`,
 * usando la formula estandar de luminancia ITU-R BT.601.
 */
export function obtenerMatrizGrises(imageData: ImageData, width: number, height: number): number[][] {
  const matrix: number[][] = [];
  for (let y = 0; y < height; y++) {
    const row: number[] = [];
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = imageData.data[idx];
      const g = imageData.data[idx + 1];
      const b = imageData.data[idx + 2];
      row.push(Math.round(0.299 * r + 0.587 * g + 0.114 * b));
    }
    matrix.push(row);
  }
  return matrix;
}

/**
 * Aplica convolucion 2D con un kernel 3x3; los pixeles fuera de la imagen se tratan como 0.
 */
function convolve3x3(matrix: number[][], height: number, width: number, kernel: number[][]): number[][] {
  const result: number[][] = [];
  for (let y = 0; y < height; y++) {
    const row: number[] = [];
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let ky = 0; ky < 3; ky++) {
        for (let kx = 0; kx < 3; kx++) {
          const ny = y + ky - 1;
          const nx = x + kx - 1;
          const val = ny >= 0 && ny < height && nx >= 0 && nx < width ? matrix[ny][nx] : 0;
          sum += val * kernel[ky][kx];
        }
      }
      row.push(sum);
    }
    result.push(row);
  }
  return result;
}

/** Filtro de media (suavizado): promedio de la vecindad 3x3 en cada pixel. */
export function aplicarFiltroMedia(matrix: number[][]): number[][] {
  const height = matrix.length;
  const width = matrix[0].length;
  const result: number[][] = [];
  for (let y = 0; y < height; y++) {
    const row: number[] = [];
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ny = y + dy;
          const nx = x + dx;
          if (ny >= 0 && ny < height && nx >= 0 && nx < width) {
            sum += matrix[ny][nx];
            count++;
          }
        }
      }
      row.push(Math.round(sum / count));
    }
    result.push(row);
  }
  return result;
}

/** Filtro de mediana: reduce ruido preservando bordes mejor que la media. */
export function aplicarFiltroMediana(matrix: number[][]): number[][] {
  const height = matrix.length;
  const width = matrix[0].length;
  const result: number[][] = [];
  for (let y = 0; y < height; y++) {
    const row: number[] = [];
    for (let x = 0; x < width; x++) {
      const neighbors: number[] = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ny = y + dy;
          const nx = x + dx;
          if (ny >= 0 && ny < height && nx >= 0 && nx < width) {
            neighbors.push(matrix[ny][nx]);
          }
        }
      }
      neighbors.sort((a, b) => a - b);
      row.push(neighbors[Math.floor(neighbors.length / 2)]);
    }
    result.push(row);
  }
  return result;
}

/** Laplaciano (realce de bordes / segunda derivada aproximada). */
export function aplicarFiltroLaplaciano(matrix: number[][]): number[][] {
  const kernel = [
    [0, -1, 0],
    [-1, 4, -1],
    [0, -1, 0],
  ];
  return convolve3x3(matrix, matrix.length, matrix[0].length, kernel);
}

/** Sobel: magnitud del gradiente combinando convoluciones Gx y Gy. */
export function aplicarFiltroSobel(matrix: number[][]): number[][] {
  const height = matrix.length;
  const width = matrix[0].length;
  const Gx = [
    [-1, 0, 1],
    [-2, 0, 2],
    [-1, 0, 1],
  ];
  const Gy = [
    [-1, -2, -1],
    [0, 0, 0],
    [1, 2, 1],
  ];
  const gxMat = convolve3x3(matrix, height, width, Gx);
  const gyMat = convolve3x3(matrix, height, width, Gy);
  const result: number[][] = [];
  for (let y = 0; y < height; y++) {
    const row: number[] = [];
    for (let x = 0; x < width; x++) {
      row.push(Math.sqrt(gxMat[y][x] ** 2 + gyMat[y][x] ** 2));
    }
    result.push(row);
  }
  return result;
}

/** Normaliza los valores de la matriz al rango 0-255 (min-max por imagen). */
export function reescalarMatriz(matrix: number[][]): number[][] {
  let min = Infinity;
  let max = -Infinity;
  for (const row of matrix) {
    for (const val of row) {
      if (val < min) min = val;
      if (val > max) max = val;
    }
  }
  const range = max - min || 1;
  return matrix.map((row) => row.map((val) => Math.round(((val - min) / range) * 255)));
}

/**
 * Dibuja la imagen en un canvas oculto y devuelve la matriz en escala de grises
 * junto con ese canvas (util como vista previa de la imagen original).
 */
export function imagenAMatrizGrises(img: HTMLImageElement): { matrix: number[][]; canvas: HTMLCanvasElement } {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, img.width, img.height);
  const matrix = obtenerMatrizGrises(imageData, img.width, img.height);
  return { matrix, canvas };
}

/** Convierte una matriz numerica en un canvas en escala de grises (RGB iguales, alpha 255). */
export function matrizAImagenCanvas(matrix: number[][]): HTMLCanvasElement {
  const height = matrix.length;
  const width = matrix[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const imageData = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const val = Math.max(0, Math.min(255, Math.round(matrix[y][x])));
      imageData.data[idx] = val;
      imageData.data[idx + 1] = val;
      imageData.data[idx + 2] = val;
      imageData.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}
