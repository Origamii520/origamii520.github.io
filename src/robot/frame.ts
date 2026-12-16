export type Trick = "wave" | "bow" | "heart";
export type Frame = {
  dark: boolean;
  seconds: number;
  gazeX: number;
  gazeY: number;
  turn: number;
  lift: number;
  bank: number;
  release: number;
  left: number;
  right: number;
  leftAim: number;
  rightAim: number;
  action: Trick | null;
  progress: number;
};
export const still: Frame = {
  dark: false,
  seconds: 0,
  gazeX: 0,
  gazeY: 0,
  turn: 0,
  lift: 0,
  bank: 0,
  release: 0,
  left: 0,
  right: 0,
  leftAim: 0,
  rightAim: 0,
  action: null,
  progress: 0,
};
