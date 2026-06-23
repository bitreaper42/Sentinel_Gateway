import { isRoleAllowed } from "./rules.js";
import routes from "../config/routes.js";

export default function authorize(req, res, next) {
    // Bypass RBAC for public routes
    const isPublic = routes.publicPaths.some(
        (path) => req.path === path || req.path.startsWith(path + "/"),
    );
    if (isPublic) {
        console.log("public path encountered!!");
        return next();
    }

    // Extract the role from JWT (req.user) or API key metadata (req.client)
    const role = req.user?.role || req.client?.role;

    if (!role) {
        return res.status(403).json({
            error: "Forbidden",
            message:
                "Access Denied: No role found associated with credentials.",
        });
    }

    // Resolve the route prefix (e.g., '/users', '/admin')
    const parts = req.path.split("/");
    const routePrefix = "/" + parts[1];

    // Verify permission
    if (!isRoleAllowed(role, routePrefix)) {
        return res.status(403).json({
            error: "Forbidden",
            message: `Access Denied: Role '${role}' is not authorized to access '${routePrefix}'.`,
        });
    }

    next();
}
