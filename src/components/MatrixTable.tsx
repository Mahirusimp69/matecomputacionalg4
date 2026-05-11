interface Props {
  matrix: number[][];
  label?: string;
  highlight?: boolean;
}

/** Tabla visual de una matriz numerica: cada celda coloreada segun intensidad 0-255. */
export default function MatrixTable({ matrix, label, highlight = false }: Props) {
  /** Devuelve color de fondo (gris) y color de texto (claro u oscuro) para legibilidad. */
  const getColor = (val: number) => {
    const intensity = Math.round(val);
    const clamped = Math.max(0, Math.min(255, intensity));
    const brightness = clamped > 128 ? 0 : 255;
    return {
      background: `rgb(${clamped},${clamped},${clamped})`,
      color: `rgba(${brightness},${brightness},${brightness}, 0.85)`,
    };
  };

  return (
    <div className="flex flex-col items-center">
      {label && (
        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mb-3 self-start">
          {label}
        </p>
      )}
      <div className={`p-1 rounded-xl bg-slate-900 border ${highlight ? 'border-blue-500/50 shadow-[0_0_20px_rgba(59,130,246,0.15)]' : 'border-slate-800'} shadow-2xl`}>
        <table className="border-separate border-spacing-[1px]">
          <tbody>
            {matrix.map((row, y) => (
              <tr key={y}>
                {row.map((val, x) => {
                  const style = getColor(val);
                  return (
                    <td
                      key={x}
                      style={{
                        background: style.background,
                        color: style.color,
                        width: '21px',
                        height: '21px',
                        minWidth: '21px',
                        fontSize: '7px',
                        fontWeight: 800,
                      }}
                      className="text-center transition-all hover:scale-125 hover:z-10 hover:shadow-lg cursor-crosshair rounded-[1px]"
                    >
                      {Math.round(val)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
