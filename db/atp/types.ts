export type AtpObjective = {
  id: string;
  objectiveOrder: number;
  code: string;
  description: string;
  jp: number;
};

export type AtpModule = {
  phase: "A" | "B" | "C" | "D" | "E" | "F";
  subject: string;
  subjectCode: string;
  grade: string;
  semester: "Ganjil" | "Genap";
  moduleId: string;
  moduleOrder: number;
  moduleTitle: string;
  sourceFolder: string;
  sourceUrl: string;
  objectives: AtpObjective[];
};
