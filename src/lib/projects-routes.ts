/**
 * URL builders for the /projects layer. Static-export safe (trailingSlash).
 */

/** Index page listing every project case study. */
export const projectsIndexHref = "/projects/";

/** Route to a single project case study. */
export const projectHref = (id: string) => `/projects/${id}/`;
