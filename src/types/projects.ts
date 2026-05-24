/**
 * Projects layer: structured case studies of large public projects (rail
 * alignments, hospitals, capital programmes, broadband, etc.). The goal of
 * this layer is "chaos to clarity": take a contentious project a citizen has
 * raised concerns about, decompose it into sourced facts (timeline, ownership,
 * impacts, EU obligations, citizen objections, comparable projects), and link
 * every fact-bearing record into the rest of the dataset by referencing
 * existing officeholders / bodies / commitments / mandates.
 *
 * Every Project lives in `data/projects/<slug>.json`. The schema below is the
 * authoritative shape; the loader (`src/lib/projects-data.ts`) and the route
 * pages (`src/app/projects/[slug]/`) treat the JSON as ground truth.
 */
import type { Source, EntityRef } from "./accountability";

/** Lifecycle state of a project. */
export type ProjectStatus =
  /** Newly announced (or re-announced) but no statutory consent yet. */
  | "announced"
  /** Currently in public consultation. */
  | "consultation"
  /** Detailed design / pre-planning. */
  | "design"
  /** With the planning authority (An Bord Pleanála etc.). */
  | "planning"
  /** Construction underway. */
  | "construction"
  /** Paused or stalled, no active programme. */
  | "stalled"
  /** Cancelled or formally abandoned. */
  | "abandoned"
  /** Operational / delivered. */
  | "delivered"
  /** Re-announced after a prior version was paused (e.g. Navan Rail 2026). */
  | "reannounced";

/** Broad sector classification for the project. */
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

/**
 * Camera position for the map to fly to when this milestone becomes active.
 * Wave E1 — choreography. Used by ProjectSimulation to drive `flyTo` on the
 * underlying MapLibre map so that narration and viewport stay in sync.
 */
export type CameraTarget = {
  /** Latitude WGS-84. */
  lat: number;
  /** Longitude WGS-84. */
  lon: number;
  /** Zoom level (MapLibre scale). */
  zoom: number;
  /** Map pitch in degrees (0 = top-down, 60 = oblique). Defaults to 0. */
  pitch?: number;
  /** Map bearing in degrees (0 = north). Defaults to 0. */
  bearing?: number;
};

/** A single dated event in the project's history. */
export type ProjectMilestone = {
  /** Stable slug within the project. */
  id: string;
  /** ISO date, may be year-only ("1958"), year-month ("2022-06"), or full ("2026-05-19"). */
  date: string;
  /** Short title for the event. */
  title: string;
  /** One-paragraph description. */
  summary: string;
  /** What kind of event this was. */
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
  /** Actors (officeholders / bodies / parties) who took the action. */
  actors?: EntityRef[];
  /** Citations backing this milestone. At least one required. */
  sources: Source[];
  /**
   * Optional camera target the map flies to when this milestone becomes
   * active. When omitted, the map keeps its current viewport.
   * (Wave E1 — choreography.)
   */
  cameraTarget?: CameraTarget;
  /**
   * Optional waypoint id to focus/pulse when this milestone is active. When
   * set, the simulation context updates `activeWaypointId` to this value.
   * (Wave E1 — choreography.)
   */
  focusWaypointId?: string;
  /**
   * Optional asset ids (matching `AffectedAsset.id` or
   * `AffectedAsset.designationRef`) to highlight on the biodiversity layer
   * when this milestone is active. (Wave E1 — choreography.)
   */
  focusAssetIds?: string[];
};

/** One waypoint (stop, junction, terminus) along a project's alignment. */
export type ProjectWaypoint = {
  /** Stable slug within the alignment. */
  id: string;
  /** Display name, e.g. "Dunshaughlin", "Black Lodge". */
  name: string;
  /** What this point represents. */
  kind: "station" | "waypoint" | "junction" | "terminus" | "depot";
  /** Latitude in WGS-84, when known. */
  lat?: number;
  /** Longitude in WGS-84, when known. */
  lon?: number;
  /** Whether the published alignment actually serves this point. False when the speaker says a town is bypassed. */
  served: boolean;
  /** Optional free-text note (e.g. "speaker disputes the alignment skips this town"). */
  note?: string;
};

/**
 * A geographic / routing footprint for the project. A project can carry
 * multiple alignments to compare variants (e.g. the 1980s historic line vs the
 * 2022 proposal vs the 2026 re-announcement). The map view (deferred) will
 * read these.
 */
export type ProjectAlignment = {
  /** Stable slug within the project. */
  id: string;
  /** Human label, e.g. "2026 re-announced alignment". */
  label: string;
  /** Which variant of the project this alignment represents. */
  variant: "current" | "historic" | "alternative" | "abandoned";
  /** Total length in kilometres, when published. */
  totalLengthKm?: number;
  /** Ordered waypoints along the alignment. */
  waypoints: ProjectWaypoint[];
  /** Citations backing this alignment. */
  sources: Source[];
};

/** A specific protected or otherwise-significant asset affected by the project. */
export type AffectedAsset = {
  /** Stable slug. */
  id: string;
  /** What kind of asset this is. */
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
  /** Display name, e.g. "Black Lodge, Dunsany Estate". */
  name: string;
  /** Designation registration number, e.g. NIAH reg no or NPWS SAC code. */
  designationRef?: string;
  /** Authority that conferred the designation, e.g. "NIAH", "NPWS", "UNESCO". */
  designatedBy?: string;
  /** Latitude / longitude when known. */
  lat?: number;
  lon?: number;
  /** Citations backing this asset record. */
  sources: Source[];
};

/** A discrete impact the project is alleged or expected to cause. */
export type ProjectImpact = {
  /** Stable slug within the project. */
  id: string;
  /** Impact category. */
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
  /** Severity, as best characterised from the cited sources. */
  severity: "minor" | "moderate" | "major" | "severe";
  /** Short title. */
  title: string;
  /** Plain-language description. */
  description: string;
  /** Specific assets touched by this impact. */
  affectedAssets?: AffectedAsset[];
  /** Mitigation proposed by the project sponsor, when published. */
  mitigation?: string;
  /** Whether the impact assessment exists yet (often it doesn't at announcement). */
  assessmentPublished?: boolean;
  /** Citations backing this impact record. */
  sources: Source[];
};

/** A legal or regulatory obligation that constrains the project. */
export type ProjectObligation = {
  /** Stable slug within the project. */
  id: string;
  /** Where the obligation comes from. */
  source:
    | "eu-directive"
    | "eu-regulation"
    | "irish-statute"
    | "irish-constitution"
    | "international-treaty"
    | "case-law";
  /** Instrument citation, e.g. "Habitats Directive 92/43/EEC, Article 6(3)". */
  instrument: string;
  /** Plain-language statement of what the obligation requires. */
  obligation: string;
  /** Canonical URL for the instrument (EUR-Lex, Irish Statute Book, etc.). */
  url?: string;
  /** What happens if the obligation is breached (e.g. infringement proceedings, court strike-down). */
  consequenceIfBreached?: string;
  /** Citations backing this obligation record. */
  sources: Source[];
};

/** A citizen-recorded objection to the project. */
export type CitizenObjection = {
  /** Stable slug within the project. */
  id: string;
  /** Who raised the objection, in displayable form. */
  raisedBy: string;
  /** Optional EntityRef into the wider dataset if the person/body is already modelled. */
  raisedByRef?: EntityRef;
  /** ISO date the objection was raised (may be year-only or year-month). */
  raisedAt: string;
  /** Channel the objection was raised through. */
  forum:
    | "public-consultation"
    | "press"
    | "social-media"
    | "public-statement"
    | "litigation"
    | "oireachtas-statement";
  /** One-paragraph summary of the objection. */
  summary: string;
  /** Verbatim text when available and short enough to inline. Longer texts live in sources. */
  fullText?: string;
  /** Citations backing this objection. */
  sources: Source[];
};

/** A government commitment (existing entity) that frames this project. */
export type RelatedCommitmentRef = {
  /** Id of the commitment in `data/accountability/commitments*.json`. */
  commitmentId: string;
  /** Why this commitment is relevant to the project. */
  relevance: string;
};

/** A comparable project (delay / cost-overrun analog) for context. */
export type ComparableProject = {
  /** Stable slug. */
  id: string;
  /** Display name, e.g. "Galway City Ring Road". */
  name: string;
  /** Years of delay attributable to environmental / planning challenge. */
  delayYears?: number;
  /** Stated cost overrun in euros, when known. */
  costOverrunEuros?: number;
  /** One-line description of why this is comparable. */
  note: string;
  /** Citations backing this comparable. */
  sources: Source[];
};

/** Cost envelope figure for the project. */
export type ProjectCost = {
  /** Central estimate in euros, when stated. */
  centralEuros?: number;
  /** Low end of the public range, when published as a range. */
  lowEuros?: number;
  /** High end of the public range, when published as a range. */
  highEuros?: number;
  /** Price-base year for the figures, e.g. 2025. */
  priceBaseYear?: number;
  /** Citations backing the figure. */
  sources: Source[];
};

/** Schedule figure for the project. */
export type ProjectSchedule = {
  /** Year the sponsor targets first revenue service / project completion. */
  projectedOpeningYear?: number;
  /** Likely delay range in years, when reasoned in the case study. */
  delayRiskYearsLow?: number;
  delayRiskYearsHigh?: number;
  /** One-line rationale for the delay range. */
  delayRationale?: string;
  /** Citations backing the schedule. */
  sources: Source[];
};

/**
 * A structured case study of a large public project. One JSON file per project
 * under `data/projects/<id>.json`.
 */
export type Project = {
  /** Stable slug, e.g. "navan-rail". URL-safe. */
  id: string;
  /** Display name. */
  name: string;
  /** One-sentence pitch (used on the index card). */
  tagline: string;
  /** One-paragraph summary distilling the case study. */
  summary: string;
  /** Lifecycle state. */
  status: ProjectStatus;
  /** Broad sector. */
  sector: ProjectSector;

  // Ownership
  /** Lead department body node id in `data/irish-public-sector.json`. */
  leadDepartmentBodyId: string | null;
  /** Lead statutory agency body node id (TII / NTA / HSE / etc.). */
  leadAgencyBodyId: string | null;
  /** Officeholders politically responsible (typically current ministers). */
  responsibleOfficeholderIds: string[];

  // Decomposed semantic web
  history: ProjectMilestone[];
  alignments: ProjectAlignment[];
  impacts: ProjectImpact[];
  obligations: ProjectObligation[];
  relatedCommitments: RelatedCommitmentRef[];
  citizenObjections: CitizenObjection[];
  comparableProjects: ComparableProject[];

  // Headline figures
  cost?: ProjectCost;
  schedule?: ProjectSchedule;

  /** Citations supporting the project record as a whole (top-level press releases / strategic outline business cases). */
  sources: Source[];

  // Authoring metadata
  /** ISO date the case study was last reviewed (YYYY-MM-DD). */
  asOf: string;
  /** Methodology stamp, e.g. "projects-1.0.0". */
  methodologyVersion: string;
};

/** Top-level wrapper for a single Project JSON file. */
export type ProjectFile = {
  project: Project;
};
