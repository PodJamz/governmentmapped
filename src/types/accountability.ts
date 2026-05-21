/**
 * Accountability data model (Phase 0 foundation).
 * Layers government duties, officeholders and political commitments on top of
 * the structural tree in data/irish-public-sector.json. Every fact-bearing
 * record carries one or more `Source` entries so claims stay auditable.
 */

/** Tier of government a record belongs to. */
export type GovLevel = 'national' | 'local-authority' | 'eu' | 'constitutional';

/** A political party. */
export type Party = {
  /** Stable slug identifier. */
  id: string;
  /** Full registered name. */
  name: string;
  /** Common abbreviation, e.g. "FF". */
  abbreviation: string;
  /** Brand colour as a hex string, e.g. "#66BB66". */
  colour: string;
  /** Officeholder id of the current party leader, if known. */
  currentLeaderId?: string;
};

/** A citation backing a fact-bearing record. */
export type Source = {
  /** Canonical URL of the source document. */
  url: string;
  /** Human-readable title of the source. */
  title: string;
  /** Publishing organisation, e.g. "gov.ie". */
  publisher: string;
  /** ISO date the source was retrieved (YYYY-MM-DD). */
  retrievedAt: string;
  /** How much weight to place on this source. */
  confidence: 'high' | 'medium' | 'low';
};

/** A period during which a person held a particular role at a body. */
export type Term = {
  /** ISO date the term began (YYYY-MM-DD). */
  from: string;
  /** ISO date the term ended, or null if ongoing. */
  to: string | null;
  /** Role held, e.g. "Taoiseach" or "Minister for Finance". */
  role: string;
  /** References a node id in data/irish-public-sector.json. */
  bodyId: string;
};

/** An elected or appointed officeholder. */
export type Officeholder = {
  /** Stable slug identifier. */
  id: string;
  /** Full name. */
  fullName: string;
  /** Party id, or null for independents. */
  partyId: string | null;
  /** Tier of government this officeholder operates at. */
  level: GovLevel;
  /** Electoral constituency or area, if applicable. */
  constituency?: string;
  /** Roles held over time. */
  terms: Term[];
  /** Citations backing this record. */
  sources: Source[];
};

/** A statutory or constitutional duty assigned to a body. */
export type Mandate = {
  /** Stable slug identifier. */
  id: string;
  /** References a node id in data/irish-public-sector.json. */
  bodyId: string;
  /** Short title of the duty. */
  title: string;
  /** What the body is obliged to do. */
  description: string;
  /** Legislation or constitutional articles establishing the mandate. */
  legislativeReferences?: string[];
  /** Citations backing this record. */
  sources: Source[];
};

/** Delivery state of a commitment. */
export type CommitmentStatus =
  | 'promised'
  | 'in-progress'
  | 'delivered'
  | 'partially-delivered'
  | 'broken'
  | 'abandoned'
  | 'stalled';

/** Where a commitment was first made. */
export type CommitmentOrigin =
  | 'programme-for-government'
  | 'manifesto'
  | 'budget'
  | 'ministerial-statement';

/** A trackable government or party commitment. */
export type Commitment = {
  /** Stable slug identifier. */
  id: string;
  /** Short title of the commitment. */
  title: string;
  /** What was promised. */
  description: string;
  /** Where the commitment originated. */
  origin: CommitmentOrigin;
  /** Current delivery state. */
  status: CommitmentStatus;
  /** Owning party id, or null if not party-specific. */
  partyId: string | null;
  /** Body responsible for delivery (node id), or null. */
  responsibleBodyId: string | null;
  /** Officeholder responsible for delivery, or null. */
  responsibleOfficeholderId: string | null;
  /** Related mandate id, or null. */
  mandateId: string | null;
  /** Citations and evidence backing the status. */
  evidence: Source[];
  /** ISO date the commitment was first stated (YYYY-MM-DD). */
  firstStatedAt: string;
  /** ISO date the record was last reviewed (YYYY-MM-DD). */
  lastUpdatedAt: string;
};

/** Top-level aggregate of all accountability records. */
export type AccountabilityDataset = {
  parties: Party[];
  officeholders: Officeholder[];
  mandates: Mandate[];
  commitments: Commitment[];
};
