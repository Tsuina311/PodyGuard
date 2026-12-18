import type { ReactElement } from 'react';
import type { NEON_AVATARS } from '@podyguard/shared';

// Each portrait shares the 48 × 48 hexagonal frame in PlayerAvatar.
export const avatarArt = {
  owl: (
    <g strokeLinejoin="round">
      <path d="M10 12 19 16Q24 13 29 16L38 12 36 22Q39 33 24 39 9 33 12 22Z"
        fill="#11234a" stroke="#61ffdf" strokeWidth="1.5" />
      <path d="M11 13 24 20 37 13 32 21 24 25 16 21Z" fill="#33eaca" />
      <path d="M14 29 21 31 24 36 27 31 34 29 24 38Z" fill="#43a7cf" />
      {[18, 30].map(x => (
        <g key={x}>
          <circle cx={x} cy="24" r="5.6" fill="#ffda54" />
          <circle cx={x} cy="24" r="3.3" fill="#081432" />
          <circle cx={x - 1} cy="23" r="1.2" fill="white" />
        </g>
      ))}
      <path d="M21 28 24 26 27 28 24 33Z" fill="#ff982e" />
    </g>
  ),
  fox: (
    <g strokeLinejoin="round" strokeWidth="1.5">
      <path d="M12 12 21 18H27L36 12 34 24 37 29 24 38 11 29 14 24Z" fill="#0b1329" stroke="#ff993d" />
      <path d="M13 14 23 22 24 32 20 29 12 28 16 24ZM35 14 25 22 24 32 28 29 36 28 32 24Z" fill="#ff7624" />
      <path d="M14 23 21 25 22 28 17 27ZM34 23 27 25 26 28 31 27Z" fill="#fff" />
      <path d="M13 29 21 30 24 33 27 30 35 29 24 37Z" fill="#ffe4bd" />
      <path d="M21 32H27L24 35Z" fill="#10132b" />
    </g>
  ),
  sentinel: (
    <g strokeLinejoin="round">
      <path d="M12 20 17 13 24 10 31 13 36 20 34 32 28 37H20L14 32Z" fill="#123d68" stroke="#59eaff" strokeWidth="1.5" />
      <path d="M18 14 24 11 30 14 27 21H21ZM12 22 20 29 19 35 14 31ZM36 22 28 29 29 35 34 31Z" fill="#6ba6ff" />
      <path d="M11 19 24 22 37 19 34 27 27 29 26 37H22L21 29 14 27Z" fill="#030b22" />
      <path d="M14 22 24 24 34 22 32 25 25 27 24 34 23 27 16 25Z" fill="#3cffff" />
    </g>
  ),
  specter: (
    <g strokeLinejoin="round">
      <path d="M9 31 15 17 24 10 33 17 39 31 31 35 24 39 17 35Z" fill="#5228a0" stroke="#dc96ff" strokeWidth="1.5" />
      <path d="M13 31 18 21 24 17 30 21 35 31 24 38Z" fill="#090820" />
      <path d="M12 29 17 19 24 14 31 19 36 29 29 22 24 20 19 22Z" fill="#bc6cff" />
      <path d="M17 25 23 27 22 30 19 29ZM31 25 25 27 26 30 29 29Z" fill="#77ffff" />
    </g>
  ),
  goblin: (
    <g strokeLinejoin="round">
      <path d="M7 17 15 20 18 15 26 13 32 17 33 20 41 17 36 27 32 28 31 34 24 38 16 34 15 28 11 27Z" fill="#eb251e" stroke="#ff6851" strokeWidth="1.5" />
      <path d="M10 20 15 22 14 26ZM38 20 33 22 34 26Z" fill="#831329" />
      <path d="M16 19 21 11 22 15 30 9 28 16 32 14 30 19Z" fill="#ffb527" />
      <path d="M15 21 22 23 21 26 17 25ZM33 21 26 23 27 26 31 25Z" fill="#fff388" />
      <path d="M24 22 27 28 21 27Z" fill="#991424" />
      <path d="M16 28Q24 32 32 28 25 40 16 28" fill="#330d22" />
      <path d="M17 27 21 31 18 32ZM31 27 27 31 30 32Z" fill="#ffffcd" />
    </g>
  ),
  elf: (
    <g strokeLinejoin="round">
      <path d="M11 35 14 17 24 9 34 17 37 35 30 31 29 38 19 38 18 31Z" fill="#067151" stroke="#50ffab" strokeWidth="1.5" />
      <path d="M7 17 16 22 18 18 24 14 31 20 32 22 41 17 35 27 31 28 24 36 17 28 13 27Z" fill="#ffc28e" />
      <path d="M13 18 24 10 35 18 31 30 28 19 16 25Z" fill="#ffe575" />
      <path d="M17 25 23 24 21 27 18 27ZM31 24 25 24 27 27 30 26Z" fill="#064337" />
      <path d="M24 14 27 18 24 22 21 18Z" fill="#00ef91" stroke="#047454" />
    </g>
  ),
  merfolk: (
    <g strokeLinejoin="round">
      <path d="M15 27 17 15 23 8 24 14 30 10 29 17 34 15 32 25Z" fill="#24ffe2" />
      <path d="M16 22 8 16 10 24 7 26 15 31 19 30M32 22 40 16 38 24 41 26 33 31 29 30" fill="#2452bd" stroke="#3edbff" strokeWidth="1.5" />
      <path d="M13 22 24 16 35 22 32 31 24 39 16 31Z" fill="#087bb7" stroke="#6bffff" strokeWidth="1.5" />
      <path d="M24 17 27 21 24 29 21 21ZM17 30 23 32 21 34ZM31 30 25 32 27 34Z" fill="#4affdd" />
      <path d="M15 23 22 26 21 28 17 27ZM33 23 26 26 27 28 31 27Z" fill="white" />
    </g>
  ),
  skeleton: (
    <g fill="#eaffff">
      <path d="M12 27Q7 11 24 11T36 27L30 30V35L27 37H21L18 35V30Z" stroke="#80cfff" strokeWidth="1.5" />
      <path d="M14 20 22 22Q22 29 15 26ZM34 20 26 22Q26 29 33 26ZM24 26 27 30H21Z" fill="#0b1431" />
      <path d="M18 32H30M22 32V37M26 32V37" stroke="#33466a" strokeWidth="1.6" />
    </g>
  ),
  vampire: (
    <g strokeLinejoin="round">
      <path d="M8 24 18 27H30L40 24 34 35 24 40 14 35Z" fill="#b50842" stroke="#ff3866" strokeWidth="1.5" />
      <path d="M13 22 15 15 24 12 33 15 35 22 32 30 24 37 16 30Z" fill="#e2d4ff" />
      <path d="M14 26 11 16 24 9 37 16 34 26 31 17 24 23 17 17Z" fill="#201336" stroke="#ff3765" strokeWidth="1.5" />
      <path d="M15 23 22 24 21 27 17 26ZM33 23 26 24 27 27 31 26Z" fill="#de0034" />
      <path d="M17 29Q24 27 31 29L24 35Z" fill="#4d0826" />
      <path d="M19 29H23L22 34ZM29 29H25L26 34Z" fill="white" />
    </g>
  ),
  dragon: (
    <g strokeLinejoin="round">
      <path d="M12 11 22 18 26 18 36 11 33 22 40 21 33 30 29 36 19 36 15 30 8 21 15 22Z" fill="#bc2e14" stroke="#ff8c29" strokeWidth="1.5" />
      <path d="M24 9 29 19 24 27 19 19ZM12 10 21 18 15 20ZM36 10 27 18 33 20Z" fill="#ffbd36" />
      <path d="M14 21 22 24 20 27 16 25ZM34 21 26 24 28 27 32 25Z" fill="#fff972" />
      <path d="M16 33 20 27 28 27 32 33 27 39 21 39Z" fill="#ff6725" />
      <path d="M19 31 23 32 22 35ZM29 31 25 32 26 35Z" fill="#511125" />
    </g>
  ),
  angel: (
    <g strokeLinejoin="round">
      <ellipse cx="24" cy="11" rx="8" ry="2.5" stroke="#ffe555" strokeWidth="2.2" fill="none" />
      <path d="M7 16 19 24 17 34 8 26 13 27 9 22 13 23ZM41 16 29 24 31 34 40 26 35 27 39 22 35 23Z" fill="white" stroke="#78e5ff" />
      <path d="M24 15C11 15 16 30 11 34L19 38 24 34 29 38 37 34C32 30 37 15 24 15Z" fill="#db771f" />
      <path d="M16 23Q24 12 32 23L31 29Q24 40 17 29Z" fill="#ffdabd" />
      <path d="M25 15Q14 14 14 27L12 34Q18 32 17 24Q22 23 25 19Q28 23 31 24Q30 32 36 34L34 26Q34 16 25 15Z" fill="#ffdf68" />
      <path d="M17 24 22 25Q21 29 18 27ZM31 24 26 25Q27 29 30 27Z" fill="#34204c" />
      <path d="M21 30Q24 29 27 30Q24 34 21 30Z" fill="#c82555" />
      <path d="M17 37 21 34 24 36 27 34 31 37 24 41Z" fill="white" />
      <path d="M24 34 26 37 24 40 22 37Z" fill="#21cafa" />
    </g>
  ),
} satisfies Record<Exclude<(typeof NEON_AVATARS)[number], 'initial'>, ReactElement>;
