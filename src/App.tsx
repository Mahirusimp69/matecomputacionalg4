import { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, AlertCircle, CheckCircle, Crop, SlidersHorizontal, Image as ImageIcon } from 'lucide-react';
import StepCard from './components/StepCard';
import MatrixTable from './components/MatrixTable';
import CanvasPreview from './components/CanvasPreview';
import {
  validarFormatoImagen,
  validarEscalaGrises,
  obtenerMatrizGrises,
  aplicarFiltroMedia,
  aplicarFiltroMediana,
  aplicarFiltroLaplaciano,
  aplicarFiltroSobel,
  reescalarMatriz,
  matrizAImagenCanvas,
  imagenAMatrizGrises,
} from './imageProcessing';

type FilterType = 'media' | 'mediana' | 'laplaciano' | 'sobel';

interface CropSelection {
  x: number;
  y: number;
}

interface FilterResult {
  type: FilterType;
  initialMatrix: number[][];
  initialCanvas: HTMLCanvasElement;
  filteredMatrix: number[][];
  rescaledMatrix?: number[][];
  resultCanvas: HTMLCanvasElement;
}

interface WholeImageResult {
  type: FilterType;
  originalCanvas: HTMLCanvasElement;
  resultCanvas: HTMLCanvasElement;
}

const CROP_SIZE = 15;

export default function App() {
  const [error, setError] = useState<string | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [imageName, setImageName] = useState('');

  const [cropMode, setCropMode] = useState<'select' | 'manual'>('select');
  const [cropPos, setCropPos] = useState<CropSelection | null>(null);
  const [manualX, setManualX] = useState('0');
  const [manualY, setManualY] = useState('0');

  const [croppedCanvas, setCroppedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [croppedMatrix, setCroppedMatrix] = useState<number[][] | null>(null);

  const [selectedFilter, setSelectedFilter] = useState<FilterType>('media');
  const [filterResult, setFilterResult] = useState<FilterResult | null>(null);
  const [filterScope, setFilterScope] = useState<'crop' | 'full'>('crop');
  const [wholeImageResult, setWholeImageResult] = useState<WholeImageResult | null>(null);
  const [isProcessingFull, setIsProcessingFull] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadImage = useCallback((file: File) => {
    setError(null);
    setImageLoaded(false);
    setCropPos(null);
    setCroppedCanvas(null);
    setCroppedMatrix(null);
    setFilterResult(null);

    if (!validarFormatoImagen(file)) {
      setError('El archivo debe ser una imagen JPG o JPEG.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, img.width, img.height);

        if (!validarEscalaGrises(imageData)) {
          setError('La imagen no está en escala de grises. Por favor carga una imagen en blanco y negro.');
          return;
        }

        setImageEl(img);
        setImageName(file.name);
        setImageLoaded(true);
        setManualX('0');
        setManualY('0');
      };
      img.src = e.target!.result as string;
    };
    reader.readAsDataURL(file);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadImage(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) loadImage(file);
  };

  useEffect(() => {
    if (!imageEl || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const maxW = 560;
    const scale = Math.min(1, maxW / imageEl.width);
    canvas.width = imageEl.width * scale;
    canvas.height = imageEl.height * scale;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(imageEl, 0, 0, canvas.width, canvas.height);

    if (cropPos) {
      const scaleX = canvas.width / imageEl.width;
      const scaleY = canvas.height / imageEl.height;
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 2]);
      ctx.strokeRect(
        cropPos.x * scaleX,
        cropPos.y * scaleY,
        CROP_SIZE * scaleX,
        CROP_SIZE * scaleY
      );
    }
  }, [imageEl, cropPos]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!imageEl || !previewCanvasRef.current || cropMode !== 'select') return;
    const canvas = previewCanvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = imageEl.width / canvas.width;
    const scaleY = imageEl.height / canvas.height;
    const rawX = (e.clientX - rect.left) * scaleX;
    const rawY = (e.clientY - rect.top) * scaleY;
    const x = Math.max(0, Math.min(Math.round(rawX), imageEl.width - CROP_SIZE));
    const y = Math.max(0, Math.min(Math.round(rawY), imageEl.height - CROP_SIZE));
    setCropPos({ x, y });
    setManualX(String(x));
    setManualY(String(y));
    setCroppedCanvas(null);
    setCroppedMatrix(null);
    setFilterResult(null);
  };

  const applyManualCrop = () => {
    if (!imageEl) return;
    const x = Math.max(0, Math.min(parseInt(manualX) || 0, imageEl.width - CROP_SIZE));
    const y = Math.max(0, Math.min(parseInt(manualY) || 0, imageEl.height - CROP_SIZE));
    setCropPos({ x, y });
    setCroppedCanvas(null);
    setCroppedMatrix(null);
    setFilterResult(null);
  };

  const generateCrop = () => {
    if (!imageEl || !cropPos) return;
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = imageEl.width;
    srcCanvas.height = imageEl.height;
    const srcCtx = srcCanvas.getContext('2d')!;
    srcCtx.drawImage(imageEl, 0, 0);
    const imgData = srcCtx.getImageData(cropPos.x, cropPos.y, CROP_SIZE, CROP_SIZE);
    const matrix = obtenerMatrizGrises(imgData, CROP_SIZE, CROP_SIZE);
    const cropCanvas = matrizAImagenCanvas(matrix);
    setCroppedMatrix(matrix);
    setCroppedCanvas(cropCanvas);
    setFilterResult(null);
  };

  const applyFilter = () => {
    if (!croppedMatrix || !croppedCanvas) return;

    let filteredMatrix: number[][];
    let rescaledMatrix: number[][] | undefined;

    if (selectedFilter === 'media') {
      filteredMatrix = aplicarFiltroMedia(croppedMatrix);
    } else if (selectedFilter === 'mediana') {
      filteredMatrix = aplicarFiltroMediana(croppedMatrix);
    } else if (selectedFilter === 'laplaciano') {
      filteredMatrix = aplicarFiltroLaplaciano(croppedMatrix);
      rescaledMatrix = reescalarMatriz(filteredMatrix);
    } else {
      filteredMatrix = aplicarFiltroSobel(croppedMatrix);
      rescaledMatrix = reescalarMatriz(filteredMatrix);
    }

    const resultCanvas = matrizAImagenCanvas(rescaledMatrix ?? filteredMatrix);

    setFilterResult({
      type: selectedFilter,
      initialMatrix: croppedMatrix,
      initialCanvas: croppedCanvas,
      filteredMatrix,
      rescaledMatrix,
      resultCanvas,
    });
  };

  const applyFilterToFullImage = () => {
    if (!imageEl) return;
    setIsProcessingFull(true);
    setTimeout(() => {
      const { matrix, canvas: originalCanvas } = imagenAMatrizGrises(imageEl);

      let filtered: number[][];
      let rescaled: number[][] | undefined;

      if (selectedFilter === 'media') {
        filtered = aplicarFiltroMedia(matrix);
      } else if (selectedFilter === 'mediana') {
        filtered = aplicarFiltroMediana(matrix);
      } else if (selectedFilter === 'laplaciano') {
        filtered = aplicarFiltroLaplaciano(matrix);
        rescaled = reescalarMatriz(filtered);
      } else {
        filtered = aplicarFiltroSobel(matrix);
        rescaled = reescalarMatriz(filtered);
      }

      const resultCanvas = matrizAImagenCanvas(rescaled ?? filtered);
      setWholeImageResult({ type: selectedFilter, originalCanvas, resultCanvas });
      setIsProcessingFull(false);
    }, 20);
  };

  const filters: { id: FilterType; label: string; desc: string }[] = [
    { id: 'media', label: 'Media', desc: 'Suavizado por promedio de vecindad 3×3' },
    { id: 'mediana', label: 'Mediana', desc: 'Suavizado preservando bordes' },
    { id: 'laplaciano', label: 'Laplaciano', desc: 'Detección de bordes por segunda derivada' },
    { id: 'sobel', label: 'Sobel', desc: 'Detección de bordes por gradiente' },
  ];

  const isEdgeFilter = filterResult?.type === 'laplaciano' || filterResult?.type === 'sobel';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-5xl mx-auto px-6 py-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-md">
            <ImageIcon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 leading-tight">Procesamiento de Imágenes</h1>
            <p className="text-sm text-gray-500">Análisis y filtros sobre recortes 15×15 píxeles en escala de grises</p>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* Step 1: Upload */}
        <StepCard step={1} title="Cargar imagen" subtitle="Solo se aceptan archivos JPG/JPEG en escala de grises" accent="bg-blue-600">
          <div
            className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
              isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'
            }`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <input ref={fileInputRef} type="file" accept=".jpg,.jpeg" className="hidden" onChange={handleFileChange} />
            <Upload className={`w-10 h-10 mx-auto mb-3 transition-colors ${isDragging ? 'text-blue-500' : 'text-gray-400'}`} />
            <p className="text-sm font-medium text-gray-700">
              Arrastra tu imagen aquí o <span className="text-blue-600 underline underline-offset-2">haz clic para seleccionar</span>
            </p>
            <p className="text-xs text-gray-400 mt-1">Solo .jpg / .jpeg — debe estar en escala de grises</p>
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-3 bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">
              <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-sm">Imagen rechazada</p>
                <p className="text-sm mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {imageLoaded && (
            <div className="mt-4 flex items-center gap-3 bg-green-50 border border-green-200 text-green-700 rounded-xl p-3">
              <CheckCircle className="w-5 h-5 flex-shrink-0" />
              <p className="text-sm font-medium">
                <span className="font-bold">{imageName}</span> — imagen válida en escala de grises
              </p>
            </div>
          )}
        </StepCard>

        {/* Step 2: Crop */}
        {imageLoaded && imageEl && (
          <StepCard step={2} title="Seleccionar recorte 15×15" subtitle="Haz clic en la imagen o ingresa coordenadas manualmente" accent="bg-teal-600">
            <div className="flex flex-col gap-5">
              {/* Mode toggle */}
              <div className="flex gap-2">
                <button
                  onClick={() => setCropMode('select')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    cropMode === 'select' ? 'bg-teal-600 text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  Clic en imagen
                </button>
                <button
                  onClick={() => setCropMode('manual')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    cropMode === 'manual' ? 'bg-teal-600 text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  Coordenadas manuales
                </button>
              </div>

              {cropMode === 'manual' && (
                <div className="flex items-end gap-3 flex-wrap">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">X (columna)</label>
                    <input
                      type="number"
                      value={manualX}
                      onChange={(e) => setManualX(e.target.value)}
                      min={0}
                      max={imageEl.width - CROP_SIZE}
                      className="w-24 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1">Y (fila)</label>
                    <input
                      type="number"
                      value={manualY}
                      onChange={(e) => setManualY(e.target.value)}
                      min={0}
                      max={imageEl.height - CROP_SIZE}
                      className="w-24 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <button
                    onClick={applyManualCrop}
                    className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm font-medium hover:bg-teal-700 transition-colors"
                  >
                    Aplicar
                  </button>
                </div>
              )}

              <div className="flex flex-col items-start gap-2">
                <p className="text-xs text-gray-400">
                  Tamaño: {imageEl.width}×{imageEl.height}px
                  {cropPos ? ` — Recorte en (${cropPos.x}, ${cropPos.y})` : ' — Haz clic para seleccionar'}
                </p>
                <canvas
                  ref={previewCanvasRef}
                  onClick={handleCanvasClick}
                  className={`rounded-xl border border-gray-200 shadow-md max-w-full ${cropMode === 'select' ? 'cursor-crosshair' : 'cursor-default'}`}
                />
              </div>

              {cropPos && (
                <div className="flex items-center gap-3">
                  <Crop className="w-4 h-4 text-teal-600" />
                  <span className="text-sm text-gray-600">
                    Recorte seleccionado: <strong>({cropPos.x}, {cropPos.y})</strong> — 15×15 píxeles
                  </span>
                  <button
                    onClick={generateCrop}
                    className="ml-auto px-5 py-2 bg-teal-600 text-white rounded-lg text-sm font-semibold hover:bg-teal-700 transition-colors shadow-sm"
                  >
                    Generar recorte
                  </button>
                </div>
              )}
            </div>
          </StepCard>
        )}

        {/* Step 3: Crop result */}
        {croppedCanvas && croppedMatrix && (
          <StepCard step={3} title="Recorte digitalizado" subtitle="Imagen original recortada, digitalización ampliada y matriz 15×15" accent="bg-slate-700">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              <div className="flex flex-col gap-3">
                <CanvasPreview canvas={croppedCanvas} label="Imagen recortada" scale={10} />
              </div>
              <div className="flex flex-col gap-3">
                <CanvasPreview canvas={croppedCanvas} label="Digitalización" scale={6} />
              </div>
              <div>
                <MatrixTable matrix={croppedMatrix} label="Matriz 15×15 (valores 0–255)" />
              </div>
            </div>
          </StepCard>
        )}

        {/* Step 4: Filter selection */}
        {croppedCanvas && croppedMatrix && (
          <StepCard step={4} title="Seleccionar filtro" subtitle="Elige un filtro y el alcance de aplicación" accent="bg-orange-600">
            <div className="space-y-5">
              {/* Filter cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {filters.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => { setSelectedFilter(f.id); setFilterResult(null); setWholeImageResult(null); }}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${
                      selectedFilter === f.id
                        ? 'border-orange-500 bg-orange-50 shadow-md'
                        : 'border-gray-200 bg-white hover:border-orange-300 hover:bg-orange-50/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <SlidersHorizontal className={`w-4 h-4 ${selectedFilter === f.id ? 'text-orange-600' : 'text-gray-400'}`} />
                      <span className={`text-sm font-bold ${selectedFilter === f.id ? 'text-orange-700' : 'text-gray-700'}`}>
                        {f.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 leading-tight">{f.desc}</p>
                  </button>
                ))}
              </div>

              {/* Scope toggle */}
              <div className="flex items-center gap-2 bg-gray-50 rounded-xl p-1 w-fit border border-gray-200">
                <button
                  onClick={() => setFilterScope('crop')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    filterScope === 'crop' ? 'bg-orange-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Recorte 15×15
                </button>
                <button
                  onClick={() => setFilterScope('full')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    filterScope === 'full' ? 'bg-orange-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Imagen completa
                </button>
              </div>

              {filterScope === 'crop' ? (
                <button
                  onClick={applyFilter}
                  className="w-full py-3 bg-orange-600 text-white rounded-xl font-semibold text-sm hover:bg-orange-700 transition-colors shadow-md"
                >
                  Aplicar {filters.find((f) => f.id === selectedFilter)?.label} al recorte
                </button>
              ) : (
                <button
                  onClick={applyFilterToFullImage}
                  disabled={isProcessingFull}
                  className="w-full py-3 bg-orange-600 text-white rounded-xl font-semibold text-sm hover:bg-orange-700 transition-colors shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isProcessingFull ? 'Procesando imagen completa...' : `Aplicar ${filters.find((f) => f.id === selectedFilter)?.label} a imagen completa`}
                </button>
              )}
            </div>
          </StepCard>
        )}

        {/* Step 5: Filter results */}
        {filterResult && !isEdgeFilter && (
          <StepCard
            step={5}
            title={`Resultado: Filtro ${filters.find((f) => f.id === filterResult.type)?.label}`}
            subtitle="Comparativa antes y después del filtro"
            accent="bg-emerald-600"
          >
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Before */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-gray-700 border-b border-gray-200 pb-2">Imagen inicial</h3>
                  <CanvasPreview canvas={filterResult.initialCanvas} label="Imagen recortada inicial" scale={10} />
                  <CanvasPreview canvas={filterResult.initialCanvas} label="Digitalización inicial" scale={6} />
                  <MatrixTable matrix={filterResult.initialMatrix} label="Matriz inicial" />
                </div>
                {/* After */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-gray-700 border-b border-gray-200 pb-2">Imagen resultante</h3>
                  <CanvasPreview canvas={filterResult.resultCanvas} label="Imagen resultante" scale={10} />
                  <CanvasPreview canvas={filterResult.resultCanvas} label="Digitalización resultante" scale={6} />
                  <MatrixTable matrix={filterResult.filteredMatrix} label="Matriz filtrada" highlight />
                </div>
              </div>
            </div>
          </StepCard>
        )}

        {filterResult && isEdgeFilter && (
          <StepCard
            step={5}
            title={`Resultado: Filtro ${filters.find((f) => f.id === filterResult.type)?.label}`}
            subtitle="Detección de bordes — valores crudos, reescalado y visualización final"
            accent="bg-emerald-600"
          >
            <div className="space-y-8">
              {/* Row 1: Initial */}
              <div>
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-4 border-b border-gray-200 pb-2">
                  Entrada
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <CanvasPreview canvas={filterResult.initialCanvas} label="Imagen recortada inicial" scale={10} />
                  <CanvasPreview canvas={filterResult.initialCanvas} label="Digitalización inicial" scale={6} />
                  <MatrixTable matrix={filterResult.initialMatrix} label="Matriz inicial (0–255)" />
                </div>
              </div>

              {/* Row 2: Filter matrices */}
              <div>
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-4 border-b border-gray-200 pb-2">
                  Matrices del filtro
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <MatrixTable
                    matrix={filterResult.filteredMatrix}
                    label={`Matriz resultante (valores crudos${filterResult.type === 'sobel' ? ' — magnitud' : ''})`}
                  />
                  <MatrixTable
                    matrix={filterResult.rescaledMatrix!}
                    label="Matriz reescalada (0–255)"
                    highlight
                  />
                </div>
              </div>

              {/* Row 3: Output */}
              <div>
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-4 border-b border-gray-200 pb-2">
                  Salida
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <CanvasPreview canvas={filterResult.resultCanvas} label="Imagen resultante" scale={10} />
                  <CanvasPreview canvas={filterResult.resultCanvas} label="Digitalización resultante" scale={6} />
                </div>
              </div>
            </div>
          </StepCard>
        )}
        {/* Step 5 alt: Whole image result */}
        {wholeImageResult && (
          <StepCard
            step={5}
            title={`Resultado: Filtro ${filters.find((f) => f.id === wholeImageResult.type)?.label} — Imagen completa`}
            subtitle="Comparativa de la imagen original vs imagen filtrada"
            accent="bg-emerald-600"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-gray-700 border-b border-gray-200 pb-2">Original</h3>
                <CanvasPreview canvas={wholeImageResult.originalCanvas} label="Imagen original" scale={1} />
              </div>
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-gray-700 border-b border-gray-200 pb-2">Filtrada</h3>
                <CanvasPreview canvas={wholeImageResult.resultCanvas} label={`Filtro ${filters.find((f) => f.id === wholeImageResult.type)?.label}`} scale={1} />
              </div>
            </div>
          </StepCard>
        )}
      </main>

      <footer className="text-center py-6 text-xs text-gray-400 border-t border-gray-200 mt-8">
        Procesamiento de imágenes — Canvas API · Sin dependencias externas
      </footer>
    </div>
  );
}
