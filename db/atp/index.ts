import { phaseAAtp } from "./phase-a";
import { phaseBAtp } from "./phase-b";
import { phaseCAtp } from "./phase-c";
import { phaseDAtp } from "./phase-d";
import { phaseEAtp } from "./phase-e";
import { phaseFAtp } from "./phase-f";

export type { AtpModule, AtpObjective } from "./types";

export const atpModules = [
  ...phaseAAtp,
  ...phaseBAtp,
  ...phaseCAtp,
  ...phaseDAtp,
  ...phaseEAtp,
  ...phaseFAtp,
];
