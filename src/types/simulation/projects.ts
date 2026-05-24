/**
 * Simulation-layer re-export of the Projects type definitions.
 *
 * The canonical source lives in `src/types/projects.ts` which is introduced by
 * PR #75 (Navan Rail case study). Until that PR merges to main this file
 * carries the minimal subset of types required by the A3 accessibility
 * primitives. Once PR #75 lands, replace this file's body with:
 *
 *   export type * from "@/types/projects";
 *
 * Types taken verbatim from src/types/projects.ts @ PR #75 commit d38a2b5.
 */
import type { Source, EntityRef } from "@/types/accountability";

export type ProjectStatus =
  | "announced"
  | "consultation"
  | "design"
  | "planning"
  | "construction"
  | "stalled"
  | "abandoned"
  | "delivered"
  | "reannounced";

export type ProjectSector =
  | "transport"
  | "health"
  | "housing"
  | "water"
  | "energy"
  | "education"
  | "digital"
  | "defence"
  | "heritage"
  | "other";

export type ProjectMilestone = {
  id: string;
  date: string;
  title: string;
  summary: string;
  kind:
    | "announcement"
    | "consultation"
    | "consultation-result"
    | "planning-decision"
    | "construction"
    | "cancellation"
    | "pause"
    | "reannouncement"
    | "statement"
    | "study"
    | "litigation"
    | "other";
  actors?: EntityRef[];
  sources: Source[];
};

export type ProjectWaypoint = {
  id: string;
  name: string;
  kind: "station" | "waypoint" | "junction" | "terminus" | "depot";
  lat?: number;
  lon?: number;
  served: boolean;
  note?: string;
};

export type ProjectAlignment = {
  id: string;
  label: string;
  variant: "current" | "historic" | "alternative" | "abandoned";
  totalLengthKm?: number;
  waypoints: ProjectWaypoint[];
  sources: Source[];
};

export type AffectedAsset = {
  id: string;
  kind:
    | "protected-structure"
    | "national-monument"
    | "sac"
    | "spa"
    | "nha"
    | "rewilding-project"
    | "ancient-woodland"
    | "biodiversity-area"
    | "residential"
    | "agricultural"
    | "watercourse"
    | "other";
  name: string;
  designationRef?: string;
  designatedBy?: string;
  lat?: number;
  lon?: number;
  sources: Source[];
};

export type ProjectImpact = {
  id: string;
  category:
    | "biodiversity"
    | "heritage"
    | "community"
    | "climate"
    | "fiscal"
    | "displacement"
    | "agricultural"
    | "transport-modal"
    | "other";
  severity: "minor" | "moderate" | "major" | "severe";
  title: string;
  description: string;
  affectedAssets?: AffectedAsset[];
  mitigation?: string;
  assessmentPublished?: boolean;
  sources: Source[];
};

export type ProjectObligation = {
  id: string;
  source:
    | "eu-directive"
    | "eu-regulation"
    | "irish-statute"
    | "irish-constitution"
    | "international-treaty"
    | "case-law";
  instrument: string;
  obligation: string;
  url?: string;
  consequenceIfBreached?: string;
  sources: Source[];
};

export type CitizenObjection = {
  id: string;
  raisedBy: string;
  raisedByRef?: EntityRef;
  raisedAt: string;
  forum:
    | "public-consultation"
    | "press"
    | "social-media"
    | "public-statement"
    | "litigation"
    | "oireachtas-statement";
  summary: string;
  fullText?: string;
  sources: Source[];
};

export type RelatedCommitmentRef = {
  commitmentId: string;
  relevance: string;
};

export type ComparableProject = {
  id: string;
  name: string;
  delayYears?: number;
  costOverrunEuros?: number;
  note: string;
  sources: Source[];
};

export type ProjectCost = {
  centralEuros?: number;
  lowEuros?: number;
  highEuros?: number;
  priceBaseYear?: number;
  sources: Source[];
};

export type ProjectSchedule = {
  projectedOpeningYear?: number;
  delayRiskYearsLow?: number;
  delayRiskYearsHigh?: number;
  delayRationale?: string;
  sources: Source[];
};

export type Project = {
  id: string;
  name: string;
  tagline: string;
  summary: string;
  status: ProjectStatus;
  sector: ProjectSector;
  leadDepartmentBodyId: string | null;
  leadAgencyBodyId: string | null;
  responsibleOfficeholderIds: string[];
  history: ProjectMilestone[];
  alignments: ProjectAlignment[];
  impacts: ProjectImpact[];
  obligations: ProjectObligation[];
  relatedCommitments: RelatedCommitmentRef[];
  citizenObjections: CitizenObjection[];
  comparableProjects: ComparableProject[];
  cost?: ProjectCost;
  schedule?: ProjectSchedule;
  sources: Source[];
  asOf: string;
  methodologyVersion: string;
};

export type ProjectFile = {
  project: Project;
};
