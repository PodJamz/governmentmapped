/**
 * Projects data layer. Loads every `data/projects/*.json` file at build time,
 * lightly type-checks the contents, and exposes typed accessors. Static-export
 * safe: no server fetch, all data is bundled.
 *
 * New projects are picked up by adding a `<slug>.json` file under
 * `data/projects/` AND adding the import below — Next.js' static analysis
 * cannot discover JSON files dynamically.
 */
import type { Project, ProjectFile } from "@/types/projects";
import navanRailJson from "../../data/projects/navan-rail.json";
import metrolinkJson from "../../data/projects/metrolink.json";
import childrensHospitalJson from "../../data/projects/childrens-hospital.json";
import busConnectsDublinJson from "../../data/projects/bus-connects-dublin.json";
import nationalBroadbandPlanJson from "../../data/projects/national-broadband-plan.json";
import disabilityCapacityReviewJson from "../../data/projects/disability-capacity-review.json";
import occupiedTerritoriesBillJson from "../../data/projects/occupied-territories-bill.json";
import shannonUsMilitaryStopoversJson from "../../data/projects/shannon-us-military-stopovers.json";
import irishDualUseExportRegimeJson from "../../data/projects/irish-dual-use-export-regime.json";
import specialEducationClassesJson from "../../data/projects/special-education-classes.json";
import grangegormanJson from "../../data/projects/grangegorman.json";
import corkLightRailJson from "../../data/projects/cork-light-rail.json";
import m20CorkLimerickJson from "../../data/projects/m20-cork-limerick.json";
import dartPlusProgrammeJson from "../../data/projects/dart-plus-programme.json";
import defenceAmendmentActJson from "../../data/projects/defence-amendment-act.json";
import slaintegareJson from "../../data/projects/slaintegare.json";
import housingForAllJson from "../../data/projects/housing-for-all.json";
import micaPyriteRedressJson from "../../data/projects/mica-pyrite-redress.json";
import motherBabyHomesRedressJson from "../../data/projects/mother-baby-homes-redress.json";
import internationalProtectionAsylumJson from "../../data/projects/international-protection-asylum.json";
import camhsMentalHealthJson from "../../data/projects/camhs-mental-health.json";
import uisceEireannJson from "../../data/projects/uisce-eireann.json";
import nationalChildcareSchemeJson from "../../data/projects/national-childcare-scheme.json";
import drugLawReformJson from "../../data/projects/drug-law-reform.json";
import ruralTransportLocalLinkJson from "../../data/projects/rural-transport-local-link.json";

const FILES: ProjectFile[] = [
  navanRailJson as ProjectFile,
  metrolinkJson as ProjectFile,
  childrensHospitalJson as ProjectFile,
  busConnectsDublinJson as ProjectFile,
  nationalBroadbandPlanJson as ProjectFile,
  disabilityCapacityReviewJson as ProjectFile,
  occupiedTerritoriesBillJson as ProjectFile,
  shannonUsMilitaryStopoversJson as ProjectFile,
  irishDualUseExportRegimeJson as ProjectFile,
  specialEducationClassesJson as ProjectFile,
  defenceAmendmentActJson as ProjectFile,
  grangegormanJson as ProjectFile,
  corkLightRailJson as ProjectFile,
  m20CorkLimerickJson as ProjectFile,
  dartPlusProgrammeJson as ProjectFile,
  slaintegareJson as ProjectFile,
  housingForAllJson as ProjectFile,
  micaPyriteRedressJson as ProjectFile,
  motherBabyHomesRedressJson as ProjectFile,
  internationalProtectionAsylumJson as ProjectFile,
  camhsMentalHealthJson as ProjectFile,
  uisceEireannJson as ProjectFile,
  nationalChildcareSchemeJson as ProjectFile,
  drugLawReformJson as ProjectFile,
  ruralTransportLocalLinkJson as ProjectFile,
];

/** Every project case study, in declaration order. */
export const projects: Project[] = FILES.map((f) => f.project);

const projectById = new Map(projects.map((p) => [p.id, p]));

/** Resolve a project by its slug id. Returns undefined when not found. */
export function getProject(id: string | null | undefined): Project | undefined {
  return id ? projectById.get(id) : undefined;
}
