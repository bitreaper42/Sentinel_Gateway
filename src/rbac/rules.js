/**
 * Simple RBAC permission mapping.
 * Key: Role name
 * Value: Array of allowed route prefixes
 */
const permissions = {
    admin: ["/admin", "/users", "/ai-chat"],
    user: ["/users", "/ai-chat"],
    "api-consumer": ["/ai-chat"],
};

/**
 * Checks if a role is allowed to access a route prefix.
 * @param {string} role - The role of the requester (e.g., 'admin')
 * @param {string} routePrefix - The requested route prefix (e.g., '/admin')
 * @returns {boolean} True if allowed, false otherwise
 */
export function isRoleAllowed(role, routePrefix) {
    const allowedPrefixes = permissions[role] || [];
    return allowedPrefixes.includes(routePrefix);
}
