import type { ReactElement } from 'react';
import type { AvatarId, PAINTED_AVATARS } from '@podyguard/shared';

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
  human: (
    <g strokeLinejoin="round">
      <path d="M12 34Q8 23 16 17L32 16Q38 22 35 33L29 37H18Z" fill="#192051" stroke="#ad8cff" strokeWidth="1.5" />
      <path d="M16 21 32 19 31 30 25 36 20 34 16 29Z" fill="#ffb38b" />
      <path d="M17 25 23 26 21 28H19ZM31 24 26 26 28 28H30Z" fill="#32174d" />
      <path d="M22 31 28 30 25 33Z" fill="#c62358" />
      <path d="M19 19Q12 28 17 35L19 31 22 20Z" fill="#e1edff" />
      <path d="M8 24 15 18 20 10 31 8 28 13 34 16 40 17Q30 22 8 24Z" fill="#4940ae" stroke="#9c9bff" strokeWidth="1.4" />
      <path d="M15 19 31 15" stroke="#ffcd55" strokeWidth="2" />
      <path d="M22 14 25 17 22 21 19 17Z" fill="#65fffe" />
      <path d="M38 23 34 28 38 29 34 35" stroke="#52ffff" strokeWidth="1.8" fill="none" />
    </g>
  ),
  spirit: (
    <g strokeLinejoin="round">
      <path d="M9 29Q15 24 9 18L16 20Q11 14 22 9L21 14Q28 9 32 16L29 27Q21 32 28 39L15 34 19 30Z"
        fill="#095677" stroke="#58ffd8" strokeWidth="1.5" />
      <path d="M14 25 21 16 29 17 32 22 28 27 24 28 21 35 20 27Z" fill="#81ffdc" />
      <path d="M20 21Q24 24 27 20L25 24Z" fill="#153479" />
      <path d="M13 31Q21 29 15 21M20 12Q18 19 28 15" fill="none" stroke="#deffff" strokeWidth="1.4" />
      <path d="M29 22H39L34 28 39 34H29L34 28Z" fill="#9c51ea" stroke="#ffc65d" strokeWidth="1.3" />
      <path d="M32 25H36L34 28 37 32H31L34 28Z" fill="#ffedff" />
    </g>
  ),
  zombie: (
    <g strokeLinejoin="round">
      <path d="M13 19 20 13 33 16 36 25 31 34 23 38 15 32Z" fill="#86c277" stroke="#bdff69" strokeWidth="1.5" />
      <path d="M13 25 10 17 16 18 15 12 23 14 27 9 30 14 36 13 35 19 39 22 33 22 30 18 24 21 23 17 17 21 16 26Z"
        fill="#332549" stroke="#bf73ff" strokeWidth="1.2" />
      <path d="M16 24Q22 21 23 26L19 28ZM32 24Q26 21 25 26L29 28Z" fill="#37325a" />
      <circle cx="19" cy="25" r="1.6" fill="#deff55" />
      <g fill="none" stroke="#ffd573" strokeWidth="1.2">
        <circle cx="18" cy="27" r="4.3" /><circle cx="30" cy="27" r="4.3" /><path d="M22 27H26" />
      </g>
      <path d="M19 33 29 32M22 31V35M26 31V34" stroke="#321038" strokeWidth="1.3" />
      <path d="M29 32Q39 36 38 25" stroke="#ff4872" strokeWidth="1.4" fill="none" />
    </g>
  ),
  rat: (
    <g strokeLinejoin="round">
      <path d="M10 31 18 27H30L38 31 24 40Z" fill="#be1944" stroke="#ffb053" strokeWidth="1.5" />
      {[15, 33].map(x => <g key={x}>
        <circle cx={x} cy="18" r="6.5" fill="#5f456f" stroke="#ffa6cb" strokeWidth="1.3" />
        <circle cx={x} cy="18" r="4" fill="#ff648e" />
      </g>)}
      <path d="M14 26 19 16 25 13 31 18 34 26 27 35H21Z" fill="#675585" stroke="#c6a9ff" strokeWidth="1.3" />
      <path d="M17 22 22 24 21 27 18 26ZM31 22 26 24 27 27 30 26Z" fill="#ffdc40" />
      <path d="M19 28 24 25 29 28 26 34H22Z" fill="#dabff1" />
      <path d="M21 29H27L24 32Z" fill="#fc447e" />
      <path d="M19 29 9 27M18 31 12 32M29 29 39 27M30 31 36 32" stroke="#fff1d2" />
      <path d="M25 33 32 35" stroke="#ffc247" strokeWidth="3" /><circle cx="32" cy="35" r="2" fill="#fff25c" />
    </g>
  ),
  cat: (
    <g strokeLinejoin="round">
      <path d="M14 12 22 17H28L36 11 35 23 37 29 26 37 16 31Z" fill="#fb9426" stroke="#ffdd76" strokeWidth="1.5" />
      <path d="M17 16 21 19 18 21ZM34 15 30 19 33 21Z" fill="#9d3352" />
      <path d="M22 17 24 22 26 17M16 23 23 25 21 28 18 27ZM34 22 27 25 29 28 32 27Z" fill="#56203d" />
      <path d="M18 25 22 26 20 27ZM32 24 28 26 30 27Z" fill="#7fffff" />
      <path d="M18 30 25 27 32 30 25 35Z" fill="#fff5c3" /><path d="M22 28H28L25 31Z" fill="#56203d" />
      <path d="M14 30 25 35 37 29 32 36 24 40Z" fill="#ff3450" />
      <path d="M12 32 11 18 14 12 15 32Z" fill="#b5faff" stroke="#64cbff" />
      <path d="M9 31H18M14 32V36" stroke="#ffdf4f" strokeWidth="2" />
    </g>
  ),
  rhino: (
    <g strokeLinejoin="round">
      <path d="M9 30 17 26H31L39 30 24 41Z" fill="#2144be" stroke="#5bd9ff" strokeWidth="1.5" />
      <path d="M12 32 20 36M36 32 28 36" stroke="#ffbf3e" strokeWidth="3" />
      <path d="M15 22 10 15 18 17 22 12H28L32 17 38 15 33 23 35 30 29 35H19L13 30Z" fill="#6077a1" stroke="#bce6ff" strokeWidth="1.5" />
      <path d="M14 20 22 22 20 25 16 24ZM34 20 26 22 28 25 32 24Z" fill="#16275f" />
      <path d="M17 23H20M28 23H31" stroke="#ffdd59" strokeWidth="1.5" />
      <path d="M16 29 20 25H28L32 29 30 34H18Z" fill="#96a9cd" />
      <path d="M18 29 22 30 21 32ZM30 29 26 30 27 32Z" fill="#20315e" />
      <path d="M20 26Q25 20 27 10L28 26 24 29Z" fill="#fff3c8" stroke="#ffce55" strokeWidth="1.2" />
      <path d="M24 18 28 19" stroke="#df8828" strokeWidth="2" />
    </g>
  ),
} satisfies Record<Exclude<AvatarId, (typeof PAINTED_AVATARS)[number] | 'initial'>, ReactElement>;
