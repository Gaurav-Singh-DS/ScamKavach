import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export type MascotMood = 'calm' | 'alert' | 'celebrating';

interface Props {
  mood: MascotMood;
  size?: number;
  withCape?: boolean;
}

export default function KavachMascot({ mood, size = 48, withCape = false }: Props) {
  const reduceMotion = useReducedMotion();

  const colors = {
    calm: { fill: '#14366b', stroke: '#60a5fa', inner: '#1e4b8f', cheek: '#fb7185' },
    alert: { fill: '#b91c1c', stroke: '#fca5a5', inner: '#991b1b', cheek: '#fda4af' },
    celebrating: { fill: '#15803d', stroke: '#fcd34d', inner: '#166534', cheek: '#fde047' },
  }[mood];

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      aria-label={`Kavach cartoon shield mascot (${mood})`}
      animate={
        reduceMotion
          ? undefined
          : mood === 'celebrating'
          ? { y: [0, -4, 0], rotate: [0, -3, 3, 0] }
          : mood === 'alert'
          ? { scale: [1, 1.05, 1] }
          : { y: [0, -2, 0] }
      }
      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
    >
      {/* Saffron hero cape */}
      {withCape && (
        <path
          d="M16 24C8 38 10 56 18 66L32 58L48 58L62 66C70 56 72 38 64 24Z"
          fill="#f59e0b"
          opacity="0.9"
        />
      )}

      {/* Outer shield body */}
      <path
        d="M40 8L14 18V36C14 53.5 25 67.5 40 72C55 67.5 66 53.5 66 36V18L40 8Z"
        fill={colors.fill}
        stroke={colors.stroke}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Inner highlight */}
      <path
        d="M40 13L19 21V36C19 50.5 28 62 40 66C52 62 61 50.5 61 36V21L40 13Z"
        fill={colors.inner}
        opacity="0.55"
      />

      {/* Cute cartoon eyes */}
      {mood === 'celebrating' ? (
        <>
          <path d="M27 36C29 32.5 33 32.5 35 36" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M45 36C47 32.5 51 32.5 53 36" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="31" cy="36" r="4.5" fill="#ffffff" />
          <circle cx="49" cy="36" r="4.5" fill="#ffffff" />
          <circle cx="32.2" cy="35.2" r="2" fill="#0f172a" />
          <circle cx="50.2" cy="35.2" r="2" fill="#0f172a" />
          <circle cx="33" cy="34.2" r="0.8" fill="#ffffff" />
          <circle cx="51" cy="34.2" r="0.8" fill="#ffffff" />
        </>
      )}

      {/* Rosy cheeks */}
      <ellipse cx="24" cy="43" rx="3.2" ry="2" fill={colors.cheek} opacity="0.65" />
      <ellipse cx="56" cy="43" rx="3.2" ry="2" fill={colors.cheek} opacity="0.65" />

      {/* Mouth */}
      {mood === 'calm' && (
        <path d="M32 47C36 51.5 44 51.5 48 47" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
      )}
      {mood === 'alert' && (
        <ellipse cx="40" cy="49" rx="4" ry="5" fill="#fde047" />
      )}
      {mood === 'celebrating' && (
        <path d="M30 45C34.5 53.5 45.5 53.5 50 45Z" fill="#fde047" />
      )}

      {/* Sparkles when celebrating */}
      {mood === 'celebrating' && (
        <>
          <circle cx="14" cy="14" r="3" fill="#fbbf24" />
          <circle cx="66" cy="14" r="2.5" fill="#fbbf24" />
          <circle cx="40" cy="4" r="2.2" fill="#fde047" />
        </>
      )}
    </motion.svg>
  );
}
