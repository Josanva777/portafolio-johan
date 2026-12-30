// Íconos propios, dibujados con el mismo grosor.
interface PropsIcono {
  className?: string;
}

const base = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const IconoFlecha = ({ className }: PropsIcono) => (
  <svg {...base} className={className}>
    <path d="M7 17 17 7M8 7h9v9" />
  </svg>
);

export const IconoWhatsapp = ({ className }: PropsIcono) => (
  <svg {...base} className={className}>
    <path d="M3.6 20.4 4.9 16A8.6 8.6 0 1 1 8.2 19.2Z" />
    <path d="M9 8.6c-.6 2.900 2.900 6.600 6 6.400.9-.1 1.500-1 1.300-1.700l-1.900-.9-.9 1c-1.300-.5-2.300-1.500-2.800-2.700l.9-1-.8-1.900c-.7-.2-1.600.1-1.800.8Z" fill="currentColor" stroke="none" />
  </svg>
);

export const IconoDescarga = ({ className }: PropsIcono) => (
  <svg {...base} className={className}>
    <path d="M12 4v11m0 0 4.500-4.500M12 15l-4.500-4.500M5 20h14" />
  </svg>
);

export const IconoBajar = ({ className }: PropsIcono) => (
  <svg {...base} className={className}>
    <path d="M12 4v15.500m0 0L5.500 13M12 19.500 18.500 13" />
  </svg>
);

export const IconoJalar = ({ className }: PropsIcono) => (
  <svg {...base} className={className}>
    <path d="M8.500 6.500 3 12l5.500 5.500M15.500 6.500 21 12l-5.500 5.500" />
  </svg>
);

export const IconoSubir = ({ className }: PropsIcono) => (
  <svg {...base} className={className}>
    <path d="M12 20V4.500m0 0L5.500 11M12 4.500 18.500 11" />
  </svg>
);
