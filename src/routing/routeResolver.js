import routes from "../config/routes.js";

/**
 * Resolves a route prefix (e.g. '/users') to its destination service URL.
 * Automatically detects the environment to route via Docker DNS or Localhost.
 * @param {string} prefix - The route prefix
 * @returns {string|null} The destination base URL, or null if not found
 */
export function resolveRoute(prefix) {
    const service = routes.services[prefix];
    if (!service) return null;

    // Detect if we are running inside a Docker container
    const isDocker = process.env.NODE_ENV === "production";

    const host = isDocker ? service.host : "localhost";
    return `http://${host}:${service.port}`;
}
