export default {
    // Backend service routing
    services: {
        "/users": "http://localhost:3001",
        "/ai-chat": "http://localhost:3002",
        "/admin": "http://localhost:3003",
    },

    // Public endpoints that do not require JWT or API Key
    publicPaths: ["/users/register", "/users/login"],
};
