import { AircraftConfig } from '../types/lopa';
import { Inch } from '../utils/layoutMath';

// 3 columns @ 28" pitch (18" seat + 20" gap + 18" seat + 20" gap + 18" seat) + 4px border/padding
const ECO_DEFAULT_BLOCK_WIDTH = Inch(18) * 3 + (Inch(28) - Inch(18)) * 2 + 4;
// 3 rows @ 18" width + 4px row gaps + 4px border/padding
const ECO_DEFAULT_BLOCK_HEIGHT = Inch(18) * 3 + 4 + 4;

export const AIRCRAFT_CONFIGS: Record<string, AircraftConfig> = {
  a320: {
    id: 'a320',
    name: 'Airbus A320',
    canvasWidth: 3002,
    canvasHeight: Inch(200),
    fuselage: {
      startY: Inch(30),
      constantStartSta: Inch(300),
      constantEndSta: Inch(1180),
      constantHeight: Inch(146),
      noseCurvature: 0.6,
      tailCurvature: 0.6,
      whiteNoseEndSta: Inch(200),
      whiteTailStartSta: Inch(1340),
      cockpit: {
        startSta: 0,
        endSta: Inch(240),
        color: '#287E8C',
      },
      tail: {
        startSta: Inch(1340),
        endSta: Inch(1500),
        fillColor: '#E8EDF1',
        outlineColor: '#64748B',
      },
      maskX: Inch(1.5),
      maskY: Inch(1.5),
      maskWidth: Inch(1498),
      maskHeight: Inch(197.5),
    },
    zones: [
      { id: 'left-vert', label: 'FWD', top: Inch(5), left: Inch(242), width: Inch(280 - 242), height: 270 },
      { id: 'top-row', label: 'UPPER', top: Inch(2), left: Inch(321), width: Inch(1244 - 321), height: Inch(61) },
      { id: 'bot-row', label: 'LOWER', top: Inch(2 + 61 + 20), left: Inch(321), width: Inch(1244 - 321), height: Inch(61) },
      { id: 'right-vert', label: 'AFT', top: Inch(15), left: Inch(1284), width: Inch(1323 - 1284), height: 230 },
    ],
    catalog: [
      {
        category: 'lavatory',
        label: 'LAV',
        color: '#0052CC',
        subTypes: [
          { id: 'lav-a', label: 'LAV A', width: 60, height: 60 },
          { id: 'lav-d', label: 'LAV D', width: 65, height: 60 },
          { id: 'lav-e', label: 'LAV E', width: 70, height: 65, allowedZoneIds: ['bot-row'] },
        ],
      },
      {
        category: 'galley',
        label: 'GAL',
        color: '#FFAB00',
        subTypes: [
          { id: 'gal-g1', label: 'G1', width: 80, height: 60 },
          { id: 'gal-g2', label: 'G2', width: 85, height: 60 },
          { id: 'gal-g3', label: 'G3', width: 90, height: 65 },
          { id: 'gal-g5', label: 'G5', width: Inch(1323 - 1284), height: 200 },
        ],
      },
      {
        category: 'seating',
        label: 'SEA',
        color: '#36B37E',
        subTypes: [
          {
            id: 'sea-eco',
            label: 'EC',
            width: ECO_DEFAULT_BLOCK_WIDTH,
            height: ECO_DEFAULT_BLOCK_HEIGHT,
            allowedZoneIds: ['top-row', 'bot-row'],
          },
          { id: 'sea-peco', label: 'PEC', width: 52, height: 52 },
          { id: 'sea-biz', label: 'BC', width: 65, height: 65 },
        ],
      },
    ],
  },

  b777: {
    id: 'b777',
    name: 'Boeing 777',
    canvasWidth: Inch(3000),
    canvasHeight: 410,
    zones: [
      { id: 'fwd-zone', label: 'FWD', top: 40, left: 20, width: 95, height: 330 },
      { id: 'upper-row', label: 'UPPER', top: 40, left: 135, width: 690, height: 95 },
      { id: 'center-row', label: 'CENTER', top: 158, left: 135, width: 690, height: 95 },
      { id: 'lower-row', label: 'LOWER', top: 275, left: 135, width: 690, height: 95 },
      { id: 'aft-zone', label: 'AFT', top: 65, left: 845, width: 105, height: 280 },
    ],
    catalog: [
      {
        category: 'lavatory',
        label: 'LAV',
        color: '#0052CC',
        subTypes: [
          { id: 'lav-w1', label: 'LAV W1', width: 75, height: 75 },
          { id: 'lav-prm', label: 'LAV PRM', width: 90, height: 80 },
        ],
      },
      {
        category: 'galley',
        label: 'GAL',
        color: '#FFAB00',
        subTypes: [
          { id: 'gal-wb1', label: 'WB-G1', width: 110, height: 75 },
          { id: 'gal-wb2', label: 'WB-G2', width: 130, height: 80 },
        ],
      },
      {
        category: 'seating',
        label: 'SEA',
        color: '#36B37E',
        subTypes: [
          {
            id: 'sea-eco',
            label: 'EC',
            width: ECO_DEFAULT_BLOCK_WIDTH,
            height: ECO_DEFAULT_BLOCK_HEIGHT,
            allowedZoneIds: ['upper-row', 'center-row', 'lower-row'],
          },
          { id: 'sea-biz', label: 'BC', width: 70, height: 70 },
          { id: 'sea-first', label: 'FC SUITE', width: 85, height: 80 },
        ],
      },
    ],
  },
};

export const AIRCRAFT_LIST = Object.values(AIRCRAFT_CONFIGS);
