import { useCallback, useEffect, useState } from 'react';
import { 
  Upload, 
  AlertCircle, 
  Crop, 
  SlidersHorizontal, 
  ArrowRight, 
  Image as ImageIcon, 
  Zap, 
  Maximize 
} from 'lucide-react';
import StepCard from './components/StepCard';
import MatrixTable from './components/MatrixTable';
import CanvasPreview from './components/CanvasPreview';
import {
  validarFormatoImagen,
  validarEscalaGrises,
  aplicarFiltroMedia,
  aplicarFiltroMediana,
  aplicarFiltroLaplaciano,
  aplicarFiltroSobel,
  reescalarMatriz,
  matrizAImagenCanvas,
  imagenAMatrizGrises,
} from './imageProcessing';

/** Identificador del algoritmo de filtrado aplicado a la imagen o al recorte. */
type FilterType = 'media' | 'mediana' | 'laplaciano' | 'sobel';

/** Centro del recorte 15x15 en coordenadas de pixel respecto a la imagen mostrada. */
interface CropSelection { x: number; y: number; }

/** Resultado del filtro sobre la ventana local: matrices y canvases para comparar entrada/salida. */
interface FilterResult {
  type: FilterType;
  initialMatrix: number[][];
  initialCanvas: HTMLCanvasElement;
  filteredMatrix: number[][];
  rescaledMatrix?: number[][];
  resultCanvas: HTMLCanvasElement;
}

/** Resultado al procesar la imagen completa: original y filtrada como canvases. */
interface WholeImageResult {
  type: FilterType;
  originalCanvas: HTMLCanvasElement;
  resultCanvas: HTMLCanvasElement;
}

const CROP_SIZE = 15;

const filters: { id: FilterType; label: string; description: string }[] = [
  { id: 'media', label: 'Media', description: 'Suavizado lineal' },
  { id: 'mediana', label: 'Mediana', description: 'Filtro estadistico' },
  { id: 'laplaciano', label: 'Laplaciano', description: 'Bordes omnidireccionales' },
  { id: 'sobel', label: 'Sobel', description: 'Gradiente diferencial' },
];

/**
 * Aplicacion principal: carga JPG en escala de grises, elige filtro y region,
 * y muestra matrices/canvases del recorte o el resultado sobre toda la imagen.
 */
export default function App() {
  const [error, setError] = useState<string | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [cropPos, setCropPos] = useState<CropSelection | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<FilterType>('media');
  const [filterScope, setFilterScope] = useState<'crop' | 'full'>('crop');
  const [filterResult, setFilterResult] = useState<FilterResult | null>(null);
  const [wholeImageResult, setWholeImageResult] = useState<WholeImageResult | null>(null);
  const [isProcessingFull, setIsProcessingFull] = useState(false);

  /** Lee un archivo (input o arrastrar/soltar), valida formato y grises, y prepara imagen y recorte inicial. */
  const handleFileUpload = (e: any) => {
    setError(null);
    const file = e.target?.files?.[0] || e.dataTransfer?.files?.[0];
    if (!file) return;
    if (!validarFormatoImagen(file)) {
      setError('Formato no valido (Solo JPG/JPEG)');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const { canvas } = imagenAMatrizGrises(img);
        const ctx = canvas.getContext('2d')!;
        if (!validarEscalaGrises(ctx.getImageData(0, 0, img.width, img.height))) {
          setError('La imagen debe estar en escala de grises.');
          return;
        }
        setImageEl(img);
        setImageLoaded(true);
        setCropPos({ x: Math.floor(img.width / 2), y: Math.floor(img.height / 2) });
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  /** Extrae 15x15 alrededor de `cropPos`, aplica el filtro seleccionado y guarda matrices + canvas de salida. */
  const applyFilter = useCallback(() => {
    if (!imageEl || !cropPos) return;
    const { matrix } = imagenAMatrizGrises(imageEl);
    const startX = Math.max(0, Math.min(cropPos.x - 7, imageEl.width - CROP_SIZE));
    const startY = Math.max(0, Math.min(cropPos.y - 7, imageEl.height - CROP_SIZE));

    const initialMatrix = matrix.slice(startY, startY + CROP_SIZE).map(row => row.slice(startX, startX + CROP_SIZE));
    const initialCanvas = matrizAImagenCanvas(initialMatrix);

    let filteredMatrix: number[][];
    let rescaledMatrix: number[][] | undefined;

    switch (selectedFilter) {
      case 'media': filteredMatrix = aplicarFiltroMedia(initialMatrix); break;
      case 'mediana': filteredMatrix = aplicarFiltroMediana(initialMatrix); break;
      case 'laplaciano': 
        filteredMatrix = aplicarFiltroLaplaciano(initialMatrix);
        rescaledMatrix = reescalarMatriz(filteredMatrix);
        break;
      case 'sobel':
        filteredMatrix = aplicarFiltroSobel(initialMatrix);
        rescaledMatrix = reescalarMatriz(filteredMatrix);
        break;
      default: return;
    }

    setFilterResult({
      type: selectedFilter,
      initialMatrix,
      initialCanvas,
      filteredMatrix,
      rescaledMatrix,
      resultCanvas: matrizAImagenCanvas(rescaledMatrix || filteredMatrix)
    });
  }, [imageEl, cropPos, selectedFilter]);

  /** Tras cargar la imagen o cambiar recorte/filtro, vuelve a calcular el resultado del recorte 15x15. */
  useEffect(() => { if (imageLoaded) applyFilter(); }, [imageLoaded, cropPos, selectedFilter, applyFilter]);

  /** Ejecuta el filtro actual sobre toda la matriz de la imagen (con reescalado si aplica) y actualiza la vista completa. */
  const processFull = () => {
    if (!imageEl) return;
    setIsProcessingFull(true);
    setFilterScope('full');
    setTimeout(() => {
      const { matrix, canvas: originalCanvas } = imagenAMatrizGrises(imageEl);
      let filtered: number[][];
      if (selectedFilter === 'media') filtered = aplicarFiltroMedia(matrix);
      else if (selectedFilter === 'mediana') filtered = aplicarFiltroMediana(matrix);
      else if (selectedFilter === 'laplaciano') filtered = reescalarMatriz(aplicarFiltroLaplaciano(matrix));
      else filtered = reescalarMatriz(aplicarFiltroSobel(matrix));

      setWholeImageResult({ type: selectedFilter, originalCanvas, resultCanvas: matrizAImagenCanvas(filtered) });
      setIsProcessingFull(false);
    }, 200);
  };

  return (
    <div className="min-h-screen bg-[#020617] text-slate-300 pb-20">
      <header className="bg-slate-900/80 backdrop-blur-md border-b border-slate-800 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Zap className="text-blue-500 fill-blue-500" size={24} />
            <h1 className="text-xl font-black text-white uppercase italic tracking-tighter">
              HISTO<span className="text-blue-500">GRAMA</span>
            </h1>
          </div>
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button 
              onClick={() => setFilterScope('crop')}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${filterScope === 'crop' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <Crop size={14} /> RECORTE
            </button>
            <button 
              onClick={() => setFilterScope('full')}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${filterScope === 'full' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <Maximize size={14} /> COMPLETO
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 mt-10 space-y-10">
        <StepCard step={1} title="Carga de Datos" subtitle="Importar matriz de imagen" accent="bg-blue-600">
          <div 
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFileUpload(e); }}
            className={`mt-4 border-2 border-dashed rounded-2xl p-10 transition-all cursor-pointer ${isDragging ? 'border-blue-500 bg-blue-500/10' : 'border-slate-800 bg-slate-900/30'}`}
          >
            <input type="file" id="up" className="hidden" onChange={handleFileUpload} />
            <label htmlFor="up" className="flex flex-col items-center gap-4 cursor-pointer">
              <Upload className="text-blue-500" size={32} />
              <span className="text-sm font-bold text-slate-400">Arrastra archivos JPG aqui</span>
            </label>
          </div>
          {error && <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-lg flex gap-2"><AlertCircle size={14}/>{error}</div>}
        </StepCard>

        <StepCard step={2} title="Configuracion" subtitle="Algoritmo de procesamiento" accent="bg-indigo-600">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
            {filters.map(f => (
              <button 
                key={f.id} 
                onClick={() => setSelectedFilter(f.id)}
                className={`p-4 rounded-xl border-2 transition-all text-left ${selectedFilter === f.id ? 'border-blue-500 bg-blue-500/5 shadow-lg' : 'border-slate-800 bg-slate-900/50'}`}
              >
                <SlidersHorizontal size={16} className={selectedFilter === f.id ? 'text-blue-500' : 'text-slate-600'} />
                <h3 className="font-bold text-white mt-2">{f.label}</h3>
                <p className="text-[10px] text-slate-500 mt-1 uppercase tracking-tighter">{f.description}</p>
              </button>
            ))}
          </div>
        </StepCard>

        {imageLoaded && imageEl && (
          <StepCard step={3} title="Muestreo" subtitle="Coordenadas de analisis" accent="bg-violet-600">
            <div className="flex flex-col md:flex-row gap-8 mt-6">
              <div className="relative rounded-xl overflow-hidden border border-slate-800 shadow-inner bg-black">
                <img 
                  src={imageEl.src} 
                  className="max-h-[400px] opacity-70 hover:opacity-100 transition-opacity cursor-crosshair"
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setCropPos({ x: Math.floor(e.clientX - r.left), y: Math.floor(e.clientY - r.top) });
                  }}
                />
                {cropPos && (
                  <div className="absolute border border-blue-400 bg-blue-500/20 shadow-[0_0_10px_rgba(59,130,246,0.5)]"
                    style={{ left: cropPos.x - 7, top: cropPos.y - 7, width: 15, height: 15 }} />
                )}
              </div>
              <div className="flex-1 flex flex-col justify-between">
                <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-4">
                  <div className="flex justify-between text-[10px] font-mono"><span className="text-slate-500">COORD_X</span><span className="text-blue-400">{cropPos?.x}px</span></div>
                  <div className="flex justify-between text-[10px] font-mono"><span className="text-slate-500">COORD_Y</span><span className="text-blue-400">{cropPos?.y}px</span></div>
                  <div className="flex justify-between text-[10px] font-mono"><span className="text-slate-500">KERNEL</span><span className="text-blue-400">15x15</span></div>
                </div>
                <button 
                  onClick={processFull}
                  className="mt-4 w-full py-4 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl shadow-lg transition-all flex items-center justify-center gap-3"
                >
                  <ImageIcon size={20} /> {isProcessingFull ? 'PROCESANDO...' : 'PROCESAR IMAGEN COMPLETA'}
                </button>
              </div>
            </div>
          </StepCard>
        )}

        {filterScope === 'crop' && filterResult && (
          <StepCard step={4} title="Analisis de Convolucion" subtitle="Transformacion de matriz" accent="bg-blue-500">
            <div className="mt-6 flex flex-col xl:flex-row items-center justify-center gap-12 bg-slate-950 p-10 rounded-3xl border border-slate-800 shadow-2xl">
              <div className="space-y-4 flex flex-col items-center">
                <MatrixTable matrix={filterResult.initialMatrix} label="Matriz de Entrada" />
                <CanvasPreview canvas={filterResult.initialCanvas} scale={10} />
              </div>
              <ArrowRight className="text-blue-500 animate-pulse hidden xl:block" size={40} />
              <div className="space-y-4 flex flex-col items-center">
                <MatrixTable matrix={filterResult.rescaledMatrix || filterResult.filteredMatrix} label="Matriz de Salida" highlight />
                <CanvasPreview canvas={filterResult.resultCanvas} scale={10} />
              </div>
            </div>
          </StepCard>
        )}

        {filterScope === 'full' && wholeImageResult && (
          <StepCard step={5} title="Resultado de Campo" subtitle="Filtrado macroscopico" accent="bg-emerald-500">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
              <CanvasPreview canvas={wholeImageResult.originalCanvas} label="Imagen Original" scale={1} />
              <CanvasPreview canvas={wholeImageResult.resultCanvas} label={`Filtro ${wholeImageResult.type} Aplicado`} scale={1} />
            </div>
          </StepCard>
        )}
      </main>
    </div>
  );
}