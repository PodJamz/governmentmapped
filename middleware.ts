import { clerkMiddleware } from "@clerk/nextjs/server";

// Middleware mounts Clerk so auth() is callable in pages and route handlers.
// We do NOT call auth.protect() here because:
//   /ask           - the page self-renders <SignInCard /> for signed-out users
//                    via useAuth(); redirecting would short-circuit that UI.
//   /api/ask       - the route handler enforces auth() at the top and returns
//                    401 JSON. Calling auth.protect() in middleware would
//                    redirect API POSTs to /sign-in (which does not exist),
//                    yielding 404 instead of the intended 401.
export default clerkMiddleware();

export const config = {
  matcher: [
    // Skip Next.js internals and all static files. Public content (the open
    // accountability dataset) stays unauthed. Only /ask and /api/ask are gated.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
