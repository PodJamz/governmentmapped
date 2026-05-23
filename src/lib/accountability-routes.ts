/**
 * URL builders for accountability entity routes. Every entity in the data web
 * has one stable, shareable route; these helpers are the single source of truth
 * for those paths so links never drift. Static-export safe (trailingSlash).
 */

/** Route to a commitment detail page. */
export const commitmentHref = (id: string) => `/accountability/commitment/${id}/`;
/** Route to an officeholder detail page. */
export const officeholderHref = (id: string) => `/accountability/officeholder/${id}/`;
/** Route to a body detail page. */
export const bodyHref = (id: string) => `/accountability/body/${id}/`;
/** Route to a party detail page. */
export const partyHref = (id: string) => `/accountability/party/${id}/`;
/** Route to a mandate detail page. */
export const mandateHref = (id: string) => `/accountability/mandate/${id}/`;
/** Route to a division detail page. */
export const divisionHref = (id: string) => `/accountability/division/${id}/`;
/** Route to a bill detail page. */
export const billHref = (id: string) => `/accountability/bill/${id}/`;
/** Route to the scoring methodology page. */
export const methodologyHref = "/accountability/methodology/";
/** Route to a fiscal claim detail page. */
export const claimHref = (id: string) => `/accountability/claim/${id}/`;
/** Route to the fiscal-model interactive page. */
export const fiscalModelHref = "/accountability/fiscal-model/";
