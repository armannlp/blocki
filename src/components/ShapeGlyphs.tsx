import type { BlockShape, CategoryId } from '../types/blocks';
import {
  BookOpen,
  Box,
  Braces,
  Calculator,
  CircleDot,
  GitBranch,
  Layers,
  List,
  Lock,
  Repeat,
  Terminal,
} from 'lucide-react';

export function CategoryIcon({
  name,
  className = 'w-3.5 h-3.5',
}: {
  name: CategoryId | 'Layers' | 'Box' | 'Terminal' | 'Repeat' | 'GitBranch' | 'Calculator' | 'List' | 'Lock' | 'CircleDot' | 'BookOpen' | 'Braces';
  className?: string;
}) {
  switch (name) {
    case 'Layers':
      return <Layers className={className} aria-hidden="true" />;
    case 'Box':
    case 'variables':
      return <Box className={className} aria-hidden="true" />;
    case 'Terminal':
    case 'output':
      return <Terminal className={className} aria-hidden="true" />;
    case 'Repeat':
    case 'loops':
      return <Repeat className={className} aria-hidden="true" />;
    case 'GitBranch':
    case 'logic':
      return <GitBranch className={className} aria-hidden="true" />;
    case 'Calculator':
    case 'math':
      return <Calculator className={className} aria-hidden="true" />;
    case 'List':
    case 'lists':
      return <List className={className} aria-hidden="true" />;
    case 'Lock':
    case 'tuples':
      return <Lock className={className} aria-hidden="true" />;
    case 'CircleDot':
    case 'sets':
      return <CircleDot className={className} aria-hidden="true" />;
    case 'BookOpen':
    case 'dicts':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'Braces':
    case 'structure':
      return <Braces className={className} aria-hidden="true" />;
  }
}

export function ShapeGlyph({
  shape,
  className = 'w-4 h-3.5 shrink-0',
}: {
  shape: BlockShape;
  className?: string;
}) {
  if (shape === 'statement') {
    return (
      <svg viewBox="0 0 24 18" className={className} fill="none" aria-hidden="true">
        <path
          d="M2 5a2 2 0 0 1 2-2h3l1-1.5h5L14 3h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-1 1.5H8L7 15H4a2 2 0 0 1-2-2V5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          fill="currentColor"
          fillOpacity="0.18"
        />
      </svg>
    );
  }
  if (shape === 'container') {
    return (
      <svg viewBox="0 0 24 18" className={className} fill="none" aria-hidden="true">
        <path
          d="M3 3a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2H8v8h13v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3Z"
          stroke="currentColor"
          strokeWidth="1.8"
          fill="currentColor"
          fillOpacity="0.18"
        />
      </svg>
    );
  }
  if (shape === 'reporter') {
    return (
      <svg viewBox="0 0 24 18" className={className} fill="none" aria-hidden="true">
        <rect
          x="2"
          y="3.5"
          width="20"
          height="11"
          rx="5.5"
          stroke="currentColor"
          strokeWidth="1.8"
          fill="currentColor"
          fillOpacity="0.18"
        />
      </svg>
    );
  }
  // boolean hexagon
  return (
    <svg viewBox="0 0 24 18" className={className} fill="none" aria-hidden="true">
      <polygon
        points="6,3 18,3 22,9 18,15 6,15 2,9"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="currentColor"
        fillOpacity="0.18"
      />
    </svg>
  );
}

/** Miniature 4-shape graphic for the Blank Journal empty state */
export function FourShapesGraphic() {
  return (
    <svg viewBox="0 0 220 84" className="w-56 h-20 mx-auto" fill="none" aria-hidden="true">
      {/* Statement block */}
      <g transform="translate(8, 12)">
        <rect x="12" y="-5" width="22" height="7" rx="3" fill="#157054" stroke="#1e1b18" strokeWidth="2" />
        <rect x="0" y="0" width="76" height="28" rx="7" fill="#157054" stroke="#1e1b18" strokeWidth="2" />
        <rect x="12" y="26" width="22" height="6" rx="3" fill="#157054" stroke="#1e1b18" strokeWidth="2" />
        <rect x="10" y="10" width="38" height="8" rx="3" fill="#fffcf6" fillOpacity="0.88" />
        <rect x="52" y="10" width="16" height="8" rx="3" fill="#000" fillOpacity="0.25" />
      </g>
      {/* Reporter capsule */}
      <g transform="translate(102, 10)">
        <rect x="0" y="0" width="60" height="26" rx="13" fill="#0f756e" stroke="#1e1b18" strokeWidth="2" />
        <rect x="12" y="9" width="36" height="8" rx="4" fill="#fffcf6" fillOpacity="0.9" />
      </g>
      {/* Boolean hexagon */}
      <g transform="translate(100, 46)">
        <polygon points="10,0 60,0 70,14 60,28 10,28 0,14" fill="#1d649b" stroke="#1e1b18" strokeWidth="2" />
        <rect x="18" y="10" width="34" height="8" rx="3" fill="#fffcf6" fillOpacity="0.9" />
      </g>
      {/* C-wrapper container */}
      <g transform="translate(174, 10)">
        <path
          d="M0 6a6 6 0 0 1 6-6h26a6 6 0 0 1 6 6v10H14v28h24v12a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V6Z"
          fill="#b84c20"
          stroke="#1e1b18"
          strokeWidth="2"
        />
        <line x1="7" y1="22" x2="7" y2="44" stroke="#000" strokeOpacity="0.22" strokeWidth="2" strokeDasharray="3 3" />
      </g>
    </svg>
  );
}
