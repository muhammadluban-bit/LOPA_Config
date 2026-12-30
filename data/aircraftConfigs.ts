import { AircraftConfig, ItemSubType } from '../types/lopa';
import { Inch, toVisualY } from '../utils/layoutMath';

function createSeatSubType(params: {
  id: string;
  label: string;
  seatWidthIn: number;
  seatHeightIn: number;
  defaultPitchIn: number;
  initialCols: number;
  initialRows: number;
  allowedZoneIds?: string[];
  panColor?: string;
  backrestColor?: string;
}): ItemSubType {
  const seatWidth = Inch(params.seatWidthIn);
  const seatHeight = toVisualY(Inch(params.seatHeightIn));
  const defaultPitch = Inch(params.defaultPitchIn);
  const visualGap = Math.max(0, defaultPitch - seatWidth);

  const blockWidth =
    params.initialCols * seatWidth +
    Math.max(0, params.initialCols - 1) * visualGap +
    4; // 1px padding + 1px border on left & right

  const blockHeight =
    params.initialRows * seatHeight +
    Math.max(0, params.initialRows - 1) * 2 +
    4; // 1px padding + 1px border on top & bottom

  return {
    id: params.id,
    label: params.label,
    width: blockWidth,
    height: blockHeight,
    allowedZoneIds: params.allowedZoneIds,
    seatConfig: {
      seatWidth,
      seatHeight,
      defaultPitch,
      initialCols: params.initialCols,
      initialRows: params.initialRows,
      panColor: params.panColor,
      backrestColor: params.backrestColor,
    },
  };
}

export const AIRCRAFT_CONFIGS: Record<string, AircraftConfig> = {
  a320: {
    id: 'a320',
    name: 'Airbus A320',
    canvasWidth: 3002,
    canvasHeight: Inch(200),
    fuselage: {
      // Fuselage geometry
      startY: Inch(30),
      constantStartSta: Inch(300),
      constantEndSta: Inch(1180),
      constantHeight: Inch(146),

      // Curvature controls
      noseCurvature: 0.6,
      tailCurvature: 0.6,

      // Independent white masking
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

      // Outer mask rectangle
      maskX: Inch(1.5),
      maskY: Inch(1.5),
      maskWidth: Inch(1498),
      maskHeight: Inch(197.5),
    },
    zones: [
      // add fuselage.startY to Y coordinates (top)
      { id: 'left-vert', label: 'FWD', top: Inch(5), left: Inch(242), width: Inch(280 - 242), height: 270 }, 
      { id: 'top-row', label: 'RIGHT', top: Inch(2), left: Inch(321), width: Inch(1244 - 321), height: Inch(61),rowPrefix:"R" },
      { id: 'bot-row', label: 'LEFT', top: Inch(2 + 61 + 20), left: Inch(321), width: Inch(1244 - 321), height: Inch(61),rowPrefix:"L" },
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
          createSeatSubType({
            id: 'sea-eco',
            label: 'EC',
            seatWidthIn: 18,
            seatHeightIn: 18,
            defaultPitchIn: 28,
            initialCols: 3,
            initialRows: 3,
            allowedZoneIds: ['top-row', 'bot-row'],
            panColor: '#4c93e4',
            backrestColor: '#325ac5',
          }),
          createSeatSubType({
            id: 'sea-peco',
            label: 'PEC',
            seatWidthIn: 20,
            seatHeightIn: 21,
            defaultPitchIn: 36,
            initialCols: 3,
            initialRows: 2,
            allowedZoneIds: ['top-row', 'bot-row'],
            panColor: '#10b981',
            backrestColor: '#047857',
          }),
          createSeatSubType({
            id: 'sea-biz',
            label: 'BC',
            seatWidthIn: 26,
            seatHeightIn: 26,
            defaultPitchIn: 44,
            initialCols: 2,
            initialRows: 2,
            allowedZoneIds: ['top-row', 'bot-row'],
            panColor: '#8b5cf6',
            backrestColor: '#5b21b6',
          }),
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
          createSeatSubType({
            id: 'sea-eco',
            label: 'EC',
            seatWidthIn: 18,
            seatHeightIn: 18,
            defaultPitchIn: 31,
            initialCols: 4,
            initialRows: 2,
            allowedZoneIds: ['upper-row', 'center-row', 'lower-row'],
            panColor: '#4c93e4',
            backrestColor: '#325ac5',
          }),
          createSeatSubType({
            id: 'sea-biz',
            label: 'BC',
            seatWidthIn: 26,
            seatHeightIn: 26,
            defaultPitchIn: 44,
            initialCols: 3,
            initialRows: 1,
            allowedZoneIds: ['upper-row', 'center-row', 'lower-row'],
            panColor: '#8b5cf6',
            backrestColor: '#5b21b6',
          }),
          { id: 'sea-first', label: 'FC SUITE', width: 85, height: 80 },
        ],
      },
    ],
  },
};

export const AIRCRAFT_LIST = Object.values(AIRCRAFT_CONFIGS);
