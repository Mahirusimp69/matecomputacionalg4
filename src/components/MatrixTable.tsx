interface Props {
  matrix: number[][];
  label?: string;
  highlight?: boolean;
}

export default function MatrixTable({ matrix, label, highlight = false }: Props) {
  const getColor = (val: number) => {
    const intensity = Math.round(val);
    const clamped = Math.max(0, Math.min(255, intensity));
    const brightness = clamped > 128 ? 0 : 255;
    return {
      background: `rgb(${clamped},${clamped},${clamped})`,
      color: `rgb(${brightness},${brightness},${brightness})`,
    };
  };

  return (
    <div className="w-full">
      {label && (
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{label}</p>
      )}
      <div className={`overflow-auto rounded-lg border ${highlight ? 'border-blue-300' : 'border-gray-200'} shadow-sm`}>
        <table className="border-collapse text-center" style={{ fontSize: '9px', lineHeight: '1' }}>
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
                        width: '28px',
                        height: '28px',
                        minWidth: '28px',
                        fontWeight: 600,
                        border: '1px solid rgba(128,128,128,0.2)',
                      }}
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
