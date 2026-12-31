import React from 'react';
import type { HerbSpecimen } from '../types.ts';

export const AtmiyaLogo: React.FC<{
  variant?: 'dark' | 'light';
  showWordmark?: boolean;
  className?: string;
}> = ({ variant = 'dark', showWordmark = false, className = '' }) => {
  const textColor = variant === 'light' ? 'text-white' : 'text-[#230A1C]';
  const logoSrc =
    variant === 'light'
      ? '/assets/atmiya/tm-hexagon-ivory.png'
      : '/assets/aistudio/atmiya_logo_tm_final_f6b51070.png';

  return (
    <span className={`inline-flex items-center gap-3 whitespace-nowrap shrink-0 ${className}`}>
      <img
        src={logoSrc}
        alt="Atmiya Ayurveda Logo"
        referrerPolicy="no-referrer"
        className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0 rounded-lg"
      />
      {showWordmark && (
        <span className={`font-editorial text-xl sm:text-2xl font-semibold tracking-tight ${textColor}`}>
          Atmiya Ayurveda
        </span>
      )}
    </span>
  );
};

export const BotanicalDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex items-center justify-center gap-4 ${className}`} aria-hidden="true">
    <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C5A059]/50" />
    <svg width="24" height="16" viewBox="0 0 24 16" fill="none">
      <path d="M12 2C14 6 14 10 12 14C10 10 10 6 12 2Z" stroke="#C5A059" strokeWidth="1.2" />
      <path d="M12 14C7.5 12 4.5 9 3 5C7 6 10 9.5 12 14Z" stroke="#C5A059" strokeWidth="1.05" strokeOpacity="0.8" />
      <path d="M12 14C16.5 12 19.5 9 21 5C17 6 14 9.5 12 14Z" stroke="#C5A059" strokeWidth="1.05" strokeOpacity="0.8" />
    </svg>
    <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C5A059]/50" />
  </div>
);

export const BotanicalSpecimenPlate: React.FC<{
  variant: HerbSpecimen['visualVariant'];
  className?: string;
}> = ({ variant, className = '' }) => {
  const paletteMap: Record<
    HerbSpecimen['visualVariant'],
    { primary: string; secondary: string; accent: string; aura: string }
  > = {
    ashwagandha: { primary: '#FDEEDA', secondary: '#E4AA91', accent: '#F29BB2', aura: 'rgba(228, 170, 145, 0.14)' },
    brahmi: { primary: '#C5D89D', secondary: '#E4AA91', accent: '#FFF8EE', aura: 'rgba(157, 192, 112, 0.14)' },
    guduchi: { primary: '#FDEEDA', secondary: '#B6CE87', accent: '#F29BB2', aura: 'rgba(228, 170, 145, 0.14)' },
    jatamansi: { primary: '#FFF8EE', secondary: '#E4AA91', accent: '#F29BB2', aura: 'rgba(242, 155, 178, 0.14)' },
    pudina: { primary: '#B6CE87', secondary: '#E4AA91', accent: '#FFF8EE', aura: 'rgba(157, 192, 112, 0.14)' },
    tulsi: { primary: '#FDEEDA', secondary: '#B6CE87', accent: '#E4AA91', aura: 'rgba(228, 170, 145, 0.14)' },
    turmeric: { primary: '#F2C97D', secondary: '#E4AA91', accent: '#FFF8EE', aura: 'rgba(242, 201, 125, 0.16)' },
  };
  const colors = paletteMap[variant];

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 50% 45%, ${colors.aura} 0%, transparent 74%)`,
      }}
    >
      <svg
        viewBox="0 0 360 400"
        fill="none"
        className="w-full h-full max-w-[340px] max-h-[380px] p-6"
        aria-hidden="true"
      >
        {/* Botanical archival plate frame */}
        <rect x="18" y="18" width="324" height="364" rx="14" stroke="#E4AA91" strokeOpacity="0.34" strokeWidth="1" />
        <rect x="26" y="26" width="308" height="348" rx="10" stroke="#FFF8EE" strokeOpacity="0.18" strokeWidth="0.7" />
        <circle cx="180" cy="192" r="112" stroke="#E4AA91" strokeOpacity="0.22" strokeDasharray="3 5" strokeWidth="1" />

        {variant === 'ashwagandha' && (
          <g>
            <path d="M180 250C178 282 162 315 148 342" stroke={colors.secondary} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M180 250C186 286 196 318 214 344" stroke={colors.secondary} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M180 250C180 290 176 324 179 354" stroke={colors.secondary} strokeWidth="2" strokeLinecap="round" />
            <path d="M180 250V108" stroke={colors.primary} strokeWidth="2.5" strokeLinecap="round" />
            <path d="M180 205C148 188 124 162 108 134" stroke={colors.primary} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M180 178C214 160 238 138 252 110" stroke={colors.primary} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M108 134C88 118 88 94 114 96C136 98 142 122 108 134Z" fill={colors.primary} fillOpacity="0.14" stroke={colors.primary} strokeWidth="1.4" />
            <path d="M252 110C272 94 272 72 246 74C224 76 218 100 252 110Z" fill={colors.primary} fillOpacity="0.14" stroke={colors.primary} strokeWidth="1.4" />
            <path d="M180 108C158 84 168 54 180 54C192 54 202 84 180 108Z" fill={colors.primary} fillOpacity="0.18" stroke={colors.primary} strokeWidth="1.4" />
            <circle cx="152" cy="184" r="6" fill={colors.accent} fillOpacity="0.45" stroke={colors.primary} strokeWidth="1" />
            <circle cx="212" cy="154" r="5.5" fill={colors.accent} fillOpacity="0.45" stroke={colors.primary} strokeWidth="1" />
            <circle cx="164" cy="132" r="5" fill={colors.accent} fillOpacity="0.45" stroke={colors.primary} strokeWidth="1" />
          </g>
        )}

        {variant === 'brahmi' && (
          <g>
            <path d="M72 268C124 240 166 210 198 176C230 142 256 106 284 78" stroke={colors.primary} strokeWidth="2.2" strokeLinecap="round" />
            {[
              [104, 248, -35],
              [136, 226, 40],
              [162, 204, -38],
              [192, 180, 38],
              [218, 152, -32],
              [244, 122, 42],
              [268, 94, -25],
            ].map(([cx, cy, rot], idx) => (
              <g key={idx} transform={`translate(${cx} ${cy}) rotate(${rot})`}>
                <path
                  d="M0 0C-14 -14 -16 -34 0 -42C16 -34 14 -14 0 0Z"
                  fill={colors.secondary}
                  fillOpacity="0.16"
                  stroke={colors.primary}
                  strokeWidth="1.35"
                />
                <path d="M0 -4V-34" stroke={colors.accent} strokeWidth="0.9" strokeOpacity="0.65" />
              </g>
            ))}
            <circle cx="222" cy="128" r="8" stroke={colors.accent} strokeWidth="1.2" fill="#3B112A" />
            <circle cx="222" cy="128" r="2.5" fill={colors.accent} />
          </g>
        )}

        {variant === 'guduchi' && (
          <g>
            <path d="M118 332C142 270 120 212 178 164C236 116 218 76 244 52" stroke={colors.secondary} strokeWidth="2.6" strokeLinecap="round" />
            {[
              [142, 232, -22, 1],
              [206, 178, 24, 0.92],
              [168, 118, -18, 0.85],
            ].map(([x, y, r, s], i) => (
              <g key={i} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
                <path
                  d="M0 0C-34 -10 -46 -42 -26 -64C-10 -80 0 -58 0 -48C0 -58 10 -80 26 -64C46 -42 34 -10 0 0Z"
                  fill={colors.primary}
                  fillOpacity="0.14"
                  stroke={colors.primary}
                  strokeWidth="1.4"
                />
                <path d="M0 -4V-46M0 -24L-18 -42M0 -24L18 -42" stroke={colors.accent} strokeWidth="0.9" strokeOpacity="0.7" />
              </g>
            ))}
          </g>
        )}

        {variant === 'jatamansi' && (
          <g>
            <path d="M180 226C166 254 152 288 158 336" stroke={colors.primary} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M180 226C184 260 198 294 206 334" stroke={colors.primary} strokeWidth="2.8" strokeLinecap="round" />
            <path d="M174 228C152 252 138 286 132 324" stroke={colors.secondary} strokeWidth="1.4" strokeDasharray="3 3" />
            <path d="M186 228C204 256 218 288 228 322" stroke={colors.secondary} strokeWidth="1.4" strokeDasharray="3 3" />
            {[-32, -16, 0, 16, 32].map((angle, i) => (
              <g key={i} transform={`translate(180 226) rotate(${angle})`}>
                <path
                  d="M0 0C-10 -52 -8 -116 0 -154C8 -116 10 -52 0 0Z"
                  fill={colors.primary}
                  fillOpacity={i === 2 ? 0.18 : 0.12}
                  stroke={colors.primary}
                  strokeWidth="1.3"
                />
              </g>
            ))}
            <circle cx="180" cy="64" r="9" stroke={colors.accent} strokeWidth="1.2" fill="#3B112A" />
            <circle cx="180" cy="64" r="3" fill={colors.accent} />
          </g>
        )}

        {variant === 'pudina' && (
          <g>
            <path d="M180 338V82" stroke={colors.primary} strokeWidth="2.2" strokeLinecap="round" />
            {[
              [180, 266, -48, 1],
              [180, 266, 48, 1],
              [180, 204, -42, 0.88],
              [180, 204, 42, 0.88],
              [180, 146, -34, 0.72],
              [180, 146, 34, 0.72],
            ].map(([x, y, r, s], i) => (
              <g key={i} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
                <path
                  d="M0 0C-22 -18 -26 -54 0 -76C26 -54 22 -18 0 0Z"
                  fill={colors.secondary}
                  fillOpacity="0.16"
                  stroke={colors.primary}
                  strokeWidth="1.35"
                />
                <path d="M0 -4V-68M0 -24L-11 -36M0 -24L11 -36M0 -42L-9 -52M0 -42L9 -52" stroke={colors.accent} strokeWidth="0.9" />
              </g>
            ))}
            <path d="M180 82C168 62 172 44 180 38C188 44 192 62 180 82Z" fill={colors.primary} fillOpacity="0.2" stroke={colors.primary} strokeWidth="1.3" />
          </g>
        )}

        {variant === 'tulsi' && (
          <g>
            <path d="M180 338V74" stroke={colors.primary} strokeWidth="2.2" strokeLinecap="round" />
            {[94, 114, 134].map((y, idx) => (
              <g key={idx}>
                <circle cx="171" cy={y} r="3.2" fill={colors.accent} fillOpacity="0.7" />
                <circle cx="189" cy={y} r="3.2" fill={colors.accent} fillOpacity="0.7" />
                <circle cx="180" cy={y - 6} r="2.6" fill={colors.primary} fillOpacity="0.6" />
              </g>
            ))}
            {[
              [180, 276, -46, 1],
              [180, 276, 46, 1],
              [180, 214, -38, 0.86],
              [180, 214, 38, 0.86],
              [180, 166, -30, 0.65],
              [180, 166, 30, 0.65],
            ].map(([x, y, r, s], i) => (
              <g key={i} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
                <path
                  d="M0 0C-18 -14 -22 -48 0 -64C22 -48 18 -14 0 0Z"
                  fill={colors.primary}
                  fillOpacity="0.14"
                  stroke={colors.primary}
                  strokeWidth="1.35"
                />
                <path d="M0 -4V-56" stroke={colors.accent} strokeWidth="0.9" />
              </g>
            ))}
          </g>
        )}

        {variant === 'turmeric' && (
          <g>
            <path
              d="M128 286C140 258 178 248 214 260C244 270 254 294 234 310C214 324 186 306 164 316C142 326 116 312 128 286Z"
              fill={colors.accent}
              fillOpacity="0.22"
              stroke={colors.primary}
              strokeWidth="1.6"
            />
            <path d="M150 282C168 276 196 278 220 288" stroke={colors.primary} strokeOpacity="0.6" strokeWidth="1" strokeDasharray="4 4" />
            <path d="M180 258C152 192 142 128 164 62C186 128 192 192 180 258Z" fill={colors.secondary} fillOpacity="0.16" stroke={colors.primary} strokeWidth="1.4" />
            <path d="M188 258C214 202 232 144 226 88C200 144 188 202 188 258Z" fill={colors.primary} fillOpacity="0.12" stroke={colors.primary} strokeWidth="1.3" />
            <path d="M164 68V252" stroke={colors.accent} strokeWidth="0.9" />
          </g>
        )}
      </svg>
    </div>
  );
};

export const ProductVisualFrame: React.FC<{
  imageUrl: string | null;
  name: string;
  packSize: string;
  className?: string;
  priority?: boolean;
}> = ({ imageUrl, name, packSize, className = '', priority = false }) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    return (
      <div
        className={`relative flex items-center justify-center bg-transparent overflow-hidden ${className}`}
      >
        <img
          src={imageUrl}
          alt={`Atmiya Ayurveda ${name} bottle`}
          width={480}
          height={480}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center bg-transparent px-6 py-5 text-center overflow-hidden ${className}`}
    >
      {/* Smoked Obsidian Crystal & Champagne Gold apothecary bottle silhouette */}
      <svg
        viewBox="0 0 180 210"
        fill="none"
        className="w-24 h-28 mb-2 transition-transform duration-200 group-hover:scale-[1.02]"
        aria-hidden="true"
      >
        <ellipse cx="90" cy="186" rx="52" ry="8" fill="#C5A059" fillOpacity="0.18" />
        <rect x="74" y="24" width="32" height="18" rx="3" stroke="#C5A059" strokeWidth="1.3" fill="#C5A059" fillOpacity="0.22" />
        <rect x="78" y="42" width="24" height="12" stroke="#DFC285" strokeOpacity="0.5" strokeWidth="1.1" fill="#1B1328" fillOpacity="0.92" />
        <path
          d="M66 64C66 57 74 54 90 54C106 54 114 57 114 64V174C114 179 110 183 105 183H75C70 183 66 179 66 174V64Z"
          fill="#FFFFFF"
          fillOpacity="0.08"
          stroke="#FFFFFF"
          strokeOpacity="0.42"
          strokeWidth="1.35"
        />
        <rect x="72" y="84" width="36" height="68" rx="4" stroke="#C5A059" strokeWidth="1.15" fill="#0B0714" fillOpacity="0.88" />
        <path d="M90 95C93 101 93 107 90 113C87 107 87 101 90 95Z" stroke="#C5A059" strokeWidth="1" />
        <path d="M90 113C84 110 80 106 79 101C84 102 88 106 90 113Z" stroke="#DFC285" strokeWidth="0.9" />
        <path d="M90 113C96 110 100 106 101 101C96 102 92 106 90 113Z" stroke="#DFC285" strokeWidth="0.9" />
        <line x1="78" y1="126" x2="102" y2="126" stroke="#C5A059" strokeOpacity="0.7" strokeWidth="1" />
        <line x1="82" y1="134" x2="98" y2="134" stroke="#DFC285" strokeOpacity="0.55" strokeWidth="1" />
      </svg>

      <p className="font-editorial text-lg font-medium text-[#FFFFFF] leading-snug">{name}</p>
      <p className="text-xs font-nav text-[#D6D1E0] mt-1">
        {packSize} · Apothecary Formulation
      </p>
    </div>
  );
};

export const DoctorPortraitFrame: React.FC<{
  photoUrl: string | null;
  name: string;
  initials: string;
}> = ({ photoUrl, name, initials }) => {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

  if (photoUrl && !failed) {
    return (
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-[#0D0A16]/60 border border-white/20">
        <img
          src={photoUrl}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <div className="relative aspect-[4/5] w-full rounded-2xl bg-gradient-to-b from-white/[0.06] to-white/[0.015] border border-white/20 flex flex-col items-center justify-center p-8 text-center">
      <div className="w-20 h-20 rounded-full border border-[#C5A059]/45 flex items-center justify-center mb-4 bg-white/[0.06] text-[#DFC285]">
        <span className="font-editorial text-2xl font-medium">{initials}</span>
      </div>
      <p className="font-editorial text-xl text-[#FFFFFF] font-medium">{name}</p>
      <p className="mt-1.5 text-xs font-nav text-[#D6D1E0]">
        Senior Ayurvedic Physician
      </p>
    </div>
  );
};
