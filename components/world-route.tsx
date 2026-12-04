import { memo, useEffect, useState } from "react";
import { AccessibilityInfo, View } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import { useTheme } from "@/lib/theme";
import { WORLD_DOTS, MAP_W, MAP_H, DC, ADDIS } from "@/lib/world-dots";

const CTRL = { x: 214, y: -12 };
const CYCLE = 4000;
const FLIGHT = 0.8; // share of the cycle spent flying; the rest is the landing pause

function bez(t: number) {
  const u = 1 - t;
  return {
    x: u * u * DC.x + 2 * u * t * CTRL.x + t * t * ADDIS.x,
    y: u * u * DC.y + 2 * u * t * CTRL.y + t * t * ADDIS.y,
    angle:
      (Math.atan2(2 * u * (CTRL.y - DC.y) + 2 * t * (ADDIS.y - CTRL.y), 2 * u * (CTRL.x - DC.x) + 2 * t * (ADDIS.x - CTRL.x)) * 180) /
      Math.PI,
  };
}

let ROUTE_LEN = 0;
{
  let prev = bez(0);
  for (let i = 1; i <= 60; i++) {
    const p = bez(i / 60);
    ROUTE_LEN += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
}
const ROUTE = `M${DC.x} ${DC.y} Q ${CTRL.x} ${CTRL.y} ${ADDIS.x} ${ADDIS.y}`;

const Dots = memo(function Dots({ land, us, et }: { land: string; us: string; et: string }) {
  return (
    <G>
      {WORLD_DOTS.map(([x, y, k], i) => (
        <Circle key={i} cx={x} cy={y} r={k === 2 ? 2 : k === 1 ? 1.75 : 1.55} fill={k === 2 ? et : k === 1 ? us : land} />
      ))}
    </G>
  );
});

/**
 * Drives the US to Ethiopia flight, about 30 updates a second.
 * p: flight progress 0..1 (eased), landed: in the pause after landing, pulse: landing ring 0..1.
 * Stays still (landed, no pulse) when the phone's Reduce Motion setting is on.
 */
export function useFlight() {
  const [state, setState] = useState({ p: 1, landed: true, pulse: 0 });
  useEffect(() => {
    let reduce = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((r) => (reduce = r))
      .catch(() => {});
    const start = Date.now();
    const id = setInterval(() => {
      if (reduce) return setState({ p: 1, landed: true, pulse: 0 });
      const phase = ((Date.now() - start) % CYCLE) / CYCLE;
      const p = Math.min(phase / FLIGHT, 1);
      const landed = phase >= FLIGHT;
      setState({ p: 1 - Math.pow(1 - p, 2), landed, pulse: landed ? (phase - FLIGHT) / (1 - FLIGHT) : 0 });
    }, 33);
    return () => clearInterval(id);
  }, []);
  return state;
}

export function WorldRoute({ p, landed, pulse = 0, width }: { p: number; landed: boolean; pulse?: number; width: number }) {
  const { c } = useTheme();
  const height = (width * MAP_H) / MAP_W;
  const plane = bez(p);
  return (
    <View
      style={{ width, height }}
      accessibilityRole="image"
      accessibilityLabel="World map: money travelling from the United States to Ethiopia"
    >
      <Svg width={width} height={height} viewBox={`0 0 ${MAP_W} ${MAP_H}`} style={{ position: "absolute" }}>
        <Dots land={c.mode === "dark" ? "#3A3150" : "#D8D0E2"} us={c.mode === "dark" ? "#7E5BB0" : "#B796DE"} et={c.pink} />
      </Svg>
      <Svg width={width} height={height} viewBox={`0 0 ${MAP_W} ${MAP_H}`} style={{ position: "absolute" }}>
        <Path d={ROUTE} fill="none" stroke={c.routeBase} strokeWidth={2} strokeDasharray="3 6" strokeLinecap="round" />
        <Path
          d={ROUTE}
          fill="none"
          stroke={c.purple}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray={`${ROUTE_LEN} ${ROUTE_LEN}`}
          strokeDashoffset={ROUTE_LEN * (1 - p)}
        />
        <Circle cx={DC.x} cy={DC.y} r={6} fill={c.purple} />
        <Circle cx={ADDIS.x} cy={ADDIS.y} r={6} fill={c.pink} />
        {landed ? (
          <Circle cx={ADDIS.x} cy={ADDIS.y} r={6 + 18 * pulse} fill="none" stroke={c.pink} strokeWidth={2} opacity={0.8 * (1 - pulse)} />
        ) : null}
        <G transform={`translate(${plane.x} ${plane.y}) rotate(${plane.angle})`}>
          <Circle r={13} fill={c.card} stroke={c.line} />
          <Path d="M-6 -6 L7 0 L-6 6 L-3 0 Z" fill={c.purple} stroke={c.purple} strokeWidth={1.2} strokeLinejoin="round" />
        </G>
      </Svg>
    </View>
  );
}
