export type Trick = "wave" | "bow" | "heart";
export type Frame = {
  dark: boolean;
  seconds: number;
  gazeX: number;
  gazeY: number;
  turn: number;
  left: number;
  right: number;
  pointX: number;
  pointY: number;
  action: Trick | null;
  progress: number;
};
export const still: Frame = {
  dark: false,
  seconds: 0,
  gazeX: 0,
  gazeY: 0,
  turn: 0,
  left: 0,
  right: 0,
  pointX: -4,
  pointY: 3,
  action: null,
  progress: 0,
};
