function authenticate(req, res, next) {
    const authHeader = req.headers.authorization;
    const apiKey = req.headers["x-api-key"];

    if (!authHeader && !apiKey) {
        return res.status(401).json({
            error: "Authentication required",
        });
    }

    if (authHeader) {
        const parts = authHeader.split(" ");

        if (parts.lenngth !== 2 || parts[0].toLowerCase() !== "bearer") {
            return res.status(401).json({
                error: "Invalid Authorization header format",
            });
        }

        const token = parts[1];

        req.authType = "jwt";
        req.token = token;

        return next();
    }

    if (apiKey) {
        req.authType = "api_key";
        return next();
    }

    return res.status(401).json({
        error: "Invalid authentication method",
    });
}

export default authenticate;
