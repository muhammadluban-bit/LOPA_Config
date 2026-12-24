import React from 'react';

import Svg, {
  Path,
  Rect,
  G,
  Defs,
  ClipPath,
} from 'react-native-svg';

import { FuselageConfig } from '../types/lopa';

interface FuselageMaskProps {
  canvasWidth: number;
  canvasHeight: number;
  config: FuselageConfig;
}

export default function FuselageMask({
  canvasWidth,
  canvasHeight,
  config,
}: FuselageMaskProps) {

  // -----------------------------------------
  // 1. FUSELAGE DIMENSIONS
  // -----------------------------------------

  
    const constantStartX = config.constantStartSta;
    const constantEndX = config.constantEndSta;

  const noseLength = constantStartX;
  const tailLength = canvasWidth - constantEndX;

  const fuselageHeight = config.constantHeight;

  // Configurable vertical positioning
const topY = config.startY ?? (canvasHeight - fuselageHeight) / 2;

const bottomY = topY + fuselageHeight;
const centerY = topY + fuselageHeight / 2;

  // -----------------------------------------
  // 2. CURVATURE SETTINGS
  // -----------------------------------------

  const noseCurvature = Math.max(
    0.1,
    Math.min(config.noseCurvature ?? 0.48, 0.9)
  );

  const tailCurvature = Math.max(
    0.1,
    Math.min(config.tailCurvature ?? 0.40, 0.9)
  );

  /*
   * Nose geometry:
   *
   * The first control point keeps the nose
   * rounded near STA 0.
   *
   * The second control point controls how
   * gradually the nose joins the constant
   * fuselage section.
   */

  const noseControlX1 = 0;

  const noseControlX2 =
    noseLength * noseCurvature;

  const noseControlUpperY1 =
    centerY - fuselageHeight * 0.38;

  const noseControlLowerY1 =
    centerY + fuselageHeight * 0.38;

  // -----------------------------------------
  // 3. TAIL TIP
  // -----------------------------------------

  const tailTipX = canvasWidth - 8;

  const tailTipHalfHeight =
    fuselageHeight * 0.035;

  const tailTipTopY =
    centerY - tailTipHalfHeight;

  const tailTipBottomY =
    centerY + tailTipHalfHeight;

  // Tail curvature control points
  const tailControlX1 =
    constantEndX + tailLength * tailCurvature;

  const tailControlX2 =
    constantEndX + tailLength * 0.82;

  const tailControlUpperY2 =
    centerY - fuselageHeight * 0.16;

  const tailControlLowerY2 =
    centerY + fuselageHeight * 0.16;

  // -----------------------------------------
  // 4. MAIN FUSELAGE OUTLINE
  // -----------------------------------------

  const fuselagePath = `
    M 0 ${centerY}

    C
      ${noseControlX1} ${noseControlUpperY1}
      ${noseControlX2} ${topY}
      ${constantStartX} ${topY}

    L ${constantEndX} ${topY}

    C
      ${tailControlX1} ${topY}
      ${tailControlX2} ${tailControlUpperY2}
      ${tailTipX} ${tailTipTopY}

    Q
      ${canvasWidth} ${centerY}
      ${tailTipX} ${tailTipBottomY}

    C
      ${tailControlX2} ${tailControlLowerY2}
      ${tailControlX1} ${bottomY}
      ${constantEndX} ${bottomY}

    L ${constantStartX} ${bottomY}

    C
      ${noseControlX2} ${bottomY}
      ${noseControlX1} ${noseControlLowerY1}
      0 ${centerY}

    Z
  `;

  // -----------------------------------------
  // 5. EXTERIOR WHITE MASK
  // -----------------------------------------

    const maskX = config.maskX ?? 0;
    const maskY = config.maskY ?? 0;
    const maskWidth = config.maskWidth ?? canvasWidth;
    const maskHeight = config.maskHeight ?? canvasHeight;

    const outerPath = `
        M ${maskX} ${maskY}
        H ${maskX + maskWidth}
        V ${maskY + maskHeight}
        H ${maskX}
        Z
    `;

  // -----------------------------------------
  // 6. INDEPENDENT WHITE MASKING
  // -----------------------------------------

    const whiteNoseEndX = Math.max(
    0,
    Math.min(canvasWidth, config.whiteNoseEndSta)
    );

    const whiteTailStartX = Math.max(
    0,
    Math.min(canvasWidth, config.whiteTailStartSta)
    );

  // -----------------------------------------
  // 7. COCKPIT CONFIGURATION
  // -----------------------------------------

    const cockpit = config.cockpit;

    const cockpitStartX = cockpit?.startSta ?? 0;
    const cockpitEndX = cockpit?.endSta ?? 0;

  const cockpitWidth = Math.max(
    0,
    cockpitEndX - cockpitStartX
  );

  const cockpitBaseX =
    cockpitStartX + cockpitWidth * 0.28;

  const cockpitGlassWidth =
    cockpitWidth * 0.18;

  const cockpitTopY =
    centerY - fuselageHeight * 0.32;

  const cockpitBottomY =
    centerY + fuselageHeight * 0.32;

  const cockpitGlassPath = `
    M
      ${cockpitBaseX + cockpitGlassWidth}
      ${cockpitTopY}

    Q
      ${cockpitBaseX - cockpitGlassWidth * 0.4}
      ${centerY - fuselageHeight * 0.20}
      ${cockpitBaseX}
      ${centerY}

    Q
      ${cockpitBaseX - cockpitGlassWidth * 0.4}
      ${centerY + fuselageHeight * 0.20}
      ${cockpitBaseX + cockpitGlassWidth}
      ${cockpitBottomY}

    L
      ${cockpitBaseX + cockpitGlassWidth * 1.18}
      ${cockpitBottomY - fuselageHeight * 0.04}

    Q
      ${cockpitBaseX + cockpitGlassWidth * 0.30}
      ${centerY}
      ${cockpitBaseX + cockpitGlassWidth * 1.18}
      ${cockpitTopY + fuselageHeight * 0.04}

    Z
  `;

  // -----------------------------------------
  // 8. SVG RENDERING
  // -----------------------------------------

  return (
    <Svg
      width={canvasWidth}
      height={canvasHeight}
      viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
      }}
    >

      <Defs>
        <ClipPath id="fuselageClip">
          <Path d={fuselagePath} />
        </ClipPath>
      </Defs>

      {/* Exterior white mask */}
      <Path
        d={`${outerPath} ${fuselagePath}`}
        fill="#FFFFFF"
        fillRule="evenodd"
      />

      {/* Independent white nose and tail */}
      <G clipPath="url(#fuselageClip)">

        <Rect
          x={0}
          y={0}
          width={whiteNoseEndX}
          height={canvasHeight}
          fill="#FFFFFF"
        />

        <Rect
          x={whiteTailStartX}
          y={0}
          width={Math.max(
            0,
            canvasWidth - whiteTailStartX
          )}
          height={canvasHeight}
          fill="#FFFFFF"
        />

      </G>

      {/* Cockpit glazing */}
      {cockpit && cockpitWidth > 0 && (

        <G clipPath="url(#fuselageClip)">

          <Path
            d={cockpitGlassPath}
            fill={cockpit.color}
            stroke="#FFFFFF"
            strokeWidth={2}
          />

          {/* Upper glazing separation */}
          <Path
            d={`
              M
                ${cockpitBaseX + cockpitGlassWidth * 0.15}
                ${centerY - fuselageHeight * 0.12}

              L
                ${cockpitBaseX + cockpitGlassWidth * 0.95}
                ${centerY - fuselageHeight * 0.16}
            `}
            stroke="#FFFFFF"
            strokeWidth={3}
          />

          {/* Lower glazing separation */}
          <Path
            d={`
              M
                ${cockpitBaseX + cockpitGlassWidth * 0.15}
                ${centerY + fuselageHeight * 0.12}

              L
                ${cockpitBaseX + cockpitGlassWidth * 0.95}
                ${centerY + fuselageHeight * 0.16}
            `}
            stroke="#FFFFFF"
            strokeWidth={3}
          />

        </G>
      )}

      {/* Main fuselage outline */}
      <Path
        d={fuselagePath}
        fill="none"
        stroke="#64748B"
        strokeWidth={2}
      />

    </Svg>
  );
}